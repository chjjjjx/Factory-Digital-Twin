// 敏感性参数名：核心用字段名，界面上翻成中文
export const SENSITIVITY_LABEL: Record<string, string> = {
  legacyQty: '旧料数量',
  unitCost: '旧料单价',
  newScrapRate: '新版本不良率',
  recallCostPerUnit: '单件召回成本',
  restartCost: '重启成本',
  hourlyStoppageLoss: '停线小时损失',
  penaltyPerDay: '拖期罚款',
  cycleSec: '瓶颈节拍',
}

export function sensitivityLabel(key: string): string {
  return SENSITIVITY_LABEL[key] ?? key
}

// 前端展示用的派生指标。只做展示聚合，不改计算内核。
import type { DecisionInput, MachineNode, Pipeline } from '../../core/types'
import { bottleneck, dailyCapacity, lineGrossDaily, lineYield } from '../../core/capacity'

export interface LineMetrics {
  bn: MachineNode | null
  takt: number          // 瓶颈节拍（秒/件）
  yield: number         // 综合良率 0~1
  oee: number           // 设备综合效率（效率均值 × 综合良率）
  cap: number           // 合格日产能 件/天
  gross: number         // 毛日产能 件/天
  avgEff: number
}

export function lineMetrics(pipeline: Pipeline): LineMetrics {
  const nodes = pipeline.nodes
  const bn = bottleneck(pipeline)
  const yld = lineYield(pipeline)
  const avgEff = nodes.length ? nodes.reduce((a, n) => a + n.params.efficiency, 0) / nodes.length : 0
  return {
    bn,
    takt: bn?.params.cycleSec ?? 0,
    yield: yld,
    oee: yld * avgEff,
    cap: dailyCapacity(pipeline),
    gross: lineGrossDaily(pipeline),
    avgEff,
  }
}

// 距交期还有几天（按 asOfDate 计算，不读系统时钟）
export function daysToDue(input: DecisionInput): number {
  const due = Date.parse(input.order.dueDate)
  const now = Date.parse(input.asOfDate)
  if (!Number.isFinite(due) || !Number.isFinite(now)) return 1
  return Math.max(1, Math.ceil((due - now) / 86400000))
}

// 订单日均需求（件/天）
export function demandDaily(input: DecisionInput): number {
  const remaining = Math.max(0, input.order.quantity - input.order.completed)
  return remaining / daysToDue(input)
}

// 产线负荷 = 日均需求 / 合格日产能；产能为 0 时返回 null
export function lineLoad(input: DecisionInput): number | null {
  const cap = dailyCapacity(input.pipeline)
  if (cap <= 0) return null
  return (demandDaily(input) / cap) * 100
}

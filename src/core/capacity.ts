// 计算内核 1/3：产能与瓶颈
// 纯函数，不用随机数、不读系统时间、倍速不进此处。
import type { MachineNode, Pipeline } from './types'

// 单工位每日毛通过量（件/天，不含良率）
// = 3600(秒/小时) / 节拍(秒/件) * 效率 * 每日工作小时
export function nodeGrossDaily(node: MachineNode): number {
  const { cycleSec, efficiency, uptimeHoursPerDay } = node.params
  if (cycleSec <= 0) return 0
  return (3600 / cycleSec) * efficiency * uptimeHoursPerDay
}

// 产线综合良率 = 各工位良率连乘
export function lineYield(pipeline: Pipeline): number {
  return pipeline.nodes.reduce((acc, n) => acc * n.params.yieldRate, 1)
}

// 产线毛日产能 = 瓶颈工位的毛通过量（线性工序取最小）
export function lineGrossDaily(pipeline: Pipeline): number {
  if (pipeline.nodes.length === 0) return 0
  return Math.min(...pipeline.nodes.map(nodeGrossDaily))
}

// 瓶颈工位节点（毛产能最小）
export function bottleneck(pipeline: Pipeline): MachineNode | null {
  if (pipeline.nodes.length === 0) return null
  return pipeline.nodes.reduce((min, n) =>
    nodeGrossDaily(n) < nodeGrossDaily(min) ? n : min
  )
}

// 产线合格日产能（旧版本）= 毛日产能 * 综合良率
export function dailyCapacity(pipeline: Pipeline): number {
  return lineGrossDaily(pipeline) * lineYield(pipeline)
}

// 新版本合格日产能 = 毛日产能 * (1 - 新版本不良率)
// 设备节拍效率不变，仅良率换为新版本
export function newDailyCapacity(pipeline: Pipeline, newScrapRate: number): number {
  return lineGrossDaily(pipeline) * (1 - newScrapRate)
}

// 瓶颈原因判断
export type BottleneckReason = 'cycle' | 'efficiency' | 'yield' | 'buffer'
export function bottleneckReason(node: MachineNode): BottleneckReason {
  // 简化：节拍最大者归 cycle，效率最低归 efficiency，良率最低归 yield，缓存最小归 buffer
  // 这里按最显著因素粗判
  const { cycleSec, efficiency, yieldRate, bufferCapacity } = node.params
  const scores = {
    cycle: cycleSec / 60,            // 节拍越大越可能是瓶颈（归一到分钟量级）
    efficiency: (1 - efficiency) * 10,
    yield: (1 - yieldRate) * 100,
    buffer: bufferCapacity > 0 ? 1 / bufferCapacity : 99
  }
  const entries = Object.entries(scores) as [BottleneckReason, number][]
  return entries.reduce((max, e) => (e[1] > max[1] ? e : max))[0]
}
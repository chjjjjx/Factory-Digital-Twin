// 幂等性 + 倍速不改结果 + 确定性
import { describe, it, expect } from 'vitest'
import { computeDecision } from '../cost'
import { initSim, runSim, step } from '../simulate'
import { dailyCapacity, lineGrossDaily, lineYield, newDailyCapacity, bottleneck } from '../capacity'
import type { DecisionInput, MachineNode } from '../types'

function makeNode(id: string): MachineNode {
  return {
    id, kind: 'assembly',
    appearance: { name: id, color: '#3b82f6', icon: 'assembly' },
    params: { cycleSec: 10, efficiency: 1.0, yieldRate: 1.0, bufferCapacity: 1000, uptimeHoursPerDay: 8 }
  }
}

const baseInput: DecisionInput = {
  pipeline: { id: 'L1', name: '主线', nodes: [makeNode('m1'), makeNode('m2'), makeNode('m3')] },
  materials: [{
    id: 'mat1', name: '旧料A', location: '仓1', quantity: 2000, unitCost: 50,
    inTransit: 0, arriveDate: '2026-01-01', isLegacy: true, refundable: false, salvageValue: 5
  }],
  order: { id: 'o1', quantity: 5000, dueDate: '2026-01-04', completed: 0, penaltyPerDay: 1000, mixAllowed: false },
  change: {
    type: 'version', forcedImmediate: false, newVersionReadyDate: '2026-01-03',
    newVersionUnitCost: 48, newScrapRate: 0.02, recallCostPerUnit: 200, restartCost: 5000,
    hourlyStoppageLoss: 500, description: '版本切换'
  },
  asOfDate: '2026-01-01'
}

describe('幂等性：同参数跑两遍数字完全一致', () => {
  it('computeDecision 两次结果 deep equal', () => {
    const r1 = computeDecision(baseInput)
    const r2 = computeDecision(baseInput)
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2))
  })

  it('runSim 两次结果 deep equal', () => {
    const p = baseInput.pipeline
    const s1 = runSim(p, 2000, 100, 1)
    const s2 = runSim(p, 2000, 100, 1)
    expect(JSON.stringify(s1)).toBe(JSON.stringify(s2))
  })

  it('step 确定性：同状态同 dt 推进两次相同', () => {
    const p = baseInput.pipeline
    const s0 = initSim(p, 2000)
    const s1 = step(s0, p, 5)
    const s2 = step(s0, p, 5)
    expect(JSON.stringify(s1)).toBe(JSON.stringify(s2))
  })
})

describe('倍速不改结果（simulate 无 speed 参数，由设计保证）', () => {
  it('simulate 接口不含 speed：步进只按物理 dtSec', () => {
    // step(state, pipeline, dtSec) —— 无 speed 入参
    // 同一物理总时长产出不变，倍速仅由 UI 层控制调用频率
    const p = baseInput.pipeline
    const total = 60
    // 大步长 vs 小步长累加，产出应接近（连续流量模型下一致）
    const coarse = runSim(p, 2000, total, 10)
    const fine = runSim(p, 2000, total, 1)
    expect(coarse.at(-1)!.output).toBeCloseTo(fine.at(-1)!.output, 0)
  })
})

describe('产能与瓶颈', () => {
  it('三工序同参数：日产能2880，瓶颈为首个节点', () => {
    const p = baseInput.pipeline
    expect(lineGrossDaily(p)).toBeCloseTo(2880, 2)
    expect(lineYield(p)).toBe(1)
    expect(dailyCapacity(p)).toBeCloseTo(2880, 2)
    expect(newDailyCapacity(p, 0.02)).toBeCloseTo(2822.4, 1)
    expect(bottleneck(p)?.id).toBe('m1')
  })
})
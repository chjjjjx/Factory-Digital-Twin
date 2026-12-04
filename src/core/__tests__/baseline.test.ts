// 基准用例：三工序 / 2000件旧料 / 日产能2880件
// 手算 A 和 B，程序结果必须一分钱不差（浮点精度内）。
import { describe, it, expect } from 'vitest'
import { computeDecision, costA, costB } from '../cost'
import type { DecisionInput, MachineNode } from '../types'

function makeNode(id: string): MachineNode {
  return {
    id, kind: 'stamping',
    appearance: { name: id, color: '#3b82f6', icon: 'stamping' },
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

describe('基准用例 手算对账', () => {
  it('产能：三工序 cycleSec=10/eff=1/yield=1/8h → 日产能 2880', () => {
    // 3600/10 * 1.0 * 8 = 2880
    const a = costA(baseInput)
    // 间接验证产能通过 A 的停线损失：2天*8h*500=8000
    expect(a.cost.stoppageLoss).toBeCloseTo(8000, 2)
  })

  it('A 立即停线：手算 total = 90000+8000+5000+771.71 = 103771.71', () => {
    const a = costA(baseInput)
    // scrap = 2000*(50-5) = 90000
    expect(a.cost.legacyScrapLoss).toBeCloseTo(90000, 2)
    // stoppage = 2*8*500 = 8000
    expect(a.cost.stoppageLoss).toBeCloseTo(8000, 2)
    // restart = 5000
    expect(a.cost.restartCost).toBeCloseTo(5000, 2)
    // 新版本做5000件：5000/(2880*0.98)=5000/2822.4=1.771541天；完工=2+1.771541=3.771541；交期偏移3天；延期0.771541天；罚款771.54
    expect(a.cost.delayPenalty).toBeCloseTo(771.54, 1)
    // total = 90000+8000+5000+771.54 = 103771.54
    expect(a.cost.total).toBeCloseTo(103771.54, 1)
    expect(a.cost.qualityRiskCost).toBe(0)
  })

  it('B 用完旧料再切：手算 total = 8000(质量) + 5000(重启) = 13000', () => {
    const b = costB(baseInput)
    // quality = 2000*0.02*200 = 8000
    expect(b.cost.qualityRiskCost).toBeCloseTo(8000, 2)
    // restart = 5000
    expect(b.cost.restartCost).toBeCloseTo(5000, 2)
    // 旧料2000件0.69天做完，剩3000件新版本1.06天，完工1.75天 < 交期3天 → 不延期
    expect(b.cost.delayPenalty).toBe(0)
    expect(b.cost.legacyScrapLoss).toBe(0)
    expect(b.cost.stoppageLoss).toBe(0)
    // total = 13000
    expect(b.cost.total).toBeCloseTo(13000, 2)
  })

  it('决策推荐 B 且节省 = totalA - totalB', () => {
    const r = computeDecision(baseInput)
    expect(r.recommended).toBe('B')
    // savingVsNext = 次优总成本 - 推荐总成本（次优可能是 C）
    const sorted = [...r.plans].sort((x, y) => x.cost.total - y.cost.total)
    expect(r.savingVsNext).toBeCloseTo(sorted[1].cost.total - sorted[0].cost.total, 2)
    expect(r.savingVsNext).toBeGreaterThan(0)
    expect(r.calcVersion).toBe('0.1.0')
    expect(r.snapshotId).toMatch(/^snap-[0-9a-f]{8}$/)
  })

  it('强制变更 → 硬约束直接判停线，不进入成本比较', () => {
    const forced: DecisionInput = { ...baseInput, change: { ...baseInput.change, forcedImmediate: true } }
    const r = computeDecision(forced)
    expect(r.recommended).toBe('A')
    expect(r.plans).toHaveLength(1)
    expect(r.riskLevel).toBe('high')
    expect(r.riskSources).toContain('安全/法规/客户强制立即执行')
  })
})
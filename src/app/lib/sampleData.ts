// 示例数据：打开即可见的三工序产线 + 旧料 + 订单 + 变更
import type { DecisionInput, MachineNode, MachineKind } from '../../core/types'

export const MACHINE_LIBRARY: { kind: MachineKind; label: string; icon: string; color: string }[] = [
  { kind: 'stamping', label: '冲压', icon: 'stamping', color: '#2f63d8' },
  { kind: 'injection', label: '注塑', icon: 'injection', color: '#0e9fae' },
  { kind: 'assembly', label: '装配', icon: 'assembly', color: '#2f63d8' },
  { kind: 'inspection', label: '检测', icon: 'inspection', color: '#1e3d7a' },
  { kind: 'packing', label: '包装', icon: 'packing', color: '#f08a24' },
  { kind: 'manual', label: '人工工位', icon: 'manual', color: '#7c8798' },
]

let _id = 100
export function nextId(prefix: string): string {
  _id += 1
  return `${prefix}${_id}`
}

export function makeNode(kind: MachineKind, label: string, color: string): MachineNode {
  return {
    id: nextId('m'),
    kind,
    appearance: { name: label, color, icon: kind },
    params: { cycleSec: 10, efficiency: 0.9, yieldRate: 0.97, bufferCapacity: 100, uptimeHoursPerDay: 8 },
  }
}

export const sampleInput: DecisionInput = {
  pipeline: {
    id: 'L1', name: '主线',
    nodes: [
      { id: 'm0', kind: 'manual', appearance: { name: '缓存区 A', color: '#3b76e8', icon: 'manual' }, params: { cycleSec: 9, efficiency: 0.97, yieldRate: 0.995, bufferCapacity: 220, uptimeHoursPerDay: 8 } },
      { id: 'm1', kind: 'stamping', appearance: { name: '冲压工位', color: '#2f63d8', icon: 'stamping' }, params: { cycleSec: 10, efficiency: 0.95, yieldRate: 0.99, bufferCapacity: 200, uptimeHoursPerDay: 8 } },
      { id: 'm2', kind: 'assembly', appearance: { name: '装配工位', color: '#3b76e8', icon: 'assembly' }, params: { cycleSec: 12, efficiency: 0.92, yieldRate: 0.98, bufferCapacity: 150, uptimeHoursPerDay: 8 } },
      { id: 'm3', kind: 'inspection', appearance: { name: '质检工位', color: '#2a508f', icon: 'inspection' }, params: { cycleSec: 8, efficiency: 0.94, yieldRate: 1.0, bufferCapacity: 100, uptimeHoursPerDay: 8 } },
      { id: 'm4', kind: 'packing', appearance: { name: '包装工位', color: '#f08a24', icon: 'packing' }, params: { cycleSec: 9, efficiency: 0.93, yieldRate: 0.995, bufferCapacity: 120, uptimeHoursPerDay: 8 } },
    ],
  },
  materials: [{
    id: 'mat1', name: '旧料A', location: '原料仓', quantity: 2000, unitCost: 50,
    inTransit: 0, arriveDate: '2026-01-01', isLegacy: true, refundable: false, salvageValue: 5,
  }],
  order: { id: 'o1', quantity: 5000, dueDate: '2026-01-04', completed: 0, penaltyPerDay: 1000, mixAllowed: false },
  change: {
    type: 'version', forcedImmediate: false, newVersionReadyDate: '2026-01-03',
    newVersionUnitCost: 48, newScrapRate: 0.02, recallCostPerUnit: 200, restartCost: 5000,
    hourlyStoppageLoss: 500, description: '新版本切换',
  },
  asOfDate: '2026-01-01',
}
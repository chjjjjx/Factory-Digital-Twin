// 机器库：齿轮加工车间设备（名称 / 型号 / 功能）
import type { DecisionInput, MachineNode, MachineKind } from '../../core/types'

export interface MachineLibItem {
  kind: MachineKind
  label: string
  model: string
  note: string
  icon: string
  color: string
  cycleSec: number
  efficiency: number
  yieldRate: number
  bufferCapacity: number
  uptimeHoursPerDay: number
}

export const MACHINE_LIBRARY: MachineLibItem[] = [
  { kind: 'lathe', label: '普通车床', model: '沈阳 CW6140', note: '毛坯外圆、内孔、平面粗加工', icon: 'lathe', color: '#2f63d8', cycleSec: 9, efficiency: 0.9, yieldRate: 0.99, bufferCapacity: 80, uptimeHoursPerDay: 8 },
  { kind: 'cncLathe', label: '数控车床', model: '沈阳 CAK80', note: '外圆、内孔、平面精加工', icon: 'lathe', color: '#2563eb', cycleSec: 7, efficiency: 0.93, yieldRate: 0.995, bufferCapacity: 80, uptimeHoursPerDay: 8 },
  { kind: 'milling', label: '万能铣床', model: 'X62W', note: '平面、沟槽、曲面、齿轮加工', icon: 'mill', color: '#0e9fae', cycleSec: 8, efficiency: 0.9, yieldRate: 0.99, bufferCapacity: 70, uptimeHoursPerDay: 8 },
  { kind: 'surfaceGrinder', label: '平面磨床', model: '杭机 M7140', note: '磨削表面平整度与光滑度', icon: 'grind', color: '#64748b', cycleSec: 8, efficiency: 0.9, yieldRate: 0.995, bufferCapacity: 60, uptimeHoursPerDay: 8 },
  { kind: 'cylindricalGrinder', label: '外圆磨床', model: 'M1432', note: '轴类外圆同心度及尺寸加工', icon: 'grind', color: '#5b6b80', cycleSec: 10, efficiency: 0.88, yieldRate: 0.995, bufferCapacity: 50, uptimeHoursPerDay: 8 },
  { kind: 'internalGrinder', label: '内圆磨床', model: 'MK250', note: '零件内圆同心度及尺寸加工', icon: 'grind', color: '#5b6b80', cycleSec: 10, efficiency: 0.88, yieldRate: 0.995, bufferCapacity: 50, uptimeHoursPerDay: 8 },
  { kind: 'verticalGrinder', label: '立磨', model: 'M7475B', note: '表面平行度及尺寸加工', icon: 'grind', color: '#6b7f96', cycleSec: 11, efficiency: 0.87, yieldRate: 0.99, bufferCapacity: 60, uptimeHoursPerDay: 8 },
  { kind: 'hobbing', label: '滚齿机', model: 'Y3180 / Y31200', note: '齿轮成型加工', icon: 'gear', color: '#b45309', cycleSec: 13, efficiency: 0.88, yieldRate: 0.99, bufferCapacity: 70, uptimeHoursPerDay: 8 },
  { kind: 'gearGrinding', label: '磨齿机', model: '德国 Niles 2.5', note: '齿轮高精度成型磨', icon: 'gear', color: '#0e7490', cycleSec: 15, efficiency: 0.86, yieldRate: 0.995, bufferCapacity: 60, uptimeHoursPerDay: 8 },
  { kind: 'gearInspection', label: '齿轮检测仪', model: '齿轮检查', note: '齿轮精度及尺寸测量', icon: 'search', color: '#1e3d7a', cycleSec: 6, efficiency: 0.95, yieldRate: 1, bufferCapacity: 40, uptimeHoursPerDay: 8 },
]

let _id = 100
export function nextId(prefix: string): string {
  _id += 1
  return `${prefix}${_id}`
}

export function makeNode(kind: MachineKind, label?: string, color?: string): MachineNode {
  const lib = MACHINE_LIBRARY.find(m => m.kind === kind) ?? MACHINE_LIBRARY[0]
  return {
    id: nextId('m'),
    kind,
    appearance: {
      name: label ?? lib.label,
      color: color ?? lib.color,
      icon: lib.icon,
      model: lib.model,
      note: lib.note,
    },
    params: {
      cycleSec: lib.cycleSec,
      efficiency: lib.efficiency,
      yieldRate: lib.yieldRate,
      bufferCapacity: lib.bufferCapacity,
      uptimeHoursPerDay: lib.uptimeHoursPerDay,
    },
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
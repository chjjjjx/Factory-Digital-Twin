// 数据契约：八张表。字段名定死，前端/计算/报告三边共用。
// 验收标准：任何一个字段都能回答"它影响哪个数字"，答不出来的删掉。

// ========== 1. 机器模板 ==========
// 机器类型库：齿轮加工设备 + 原有通用工位
export type MachineKind =
  | 'lathe'              // 普通车床
  | 'cncLathe'           // 数控车床
  | 'milling'            // 万能铣床
  | 'surfaceGrinder'     // 平面磨床
  | 'cylindricalGrinder' // 外圆磨床
  | 'internalGrinder'    // 内圆磨床
  | 'verticalGrinder'    // 立磨
  | 'hobbing'            // 滚齿机
  | 'gearGrinding'       // 磨齿机
  | 'gearInspection'     // 齿轮检测仪
  | 'stamping'           // 冲压
  | 'injection'          // 注塑
  | 'assembly'           // 装配
  | 'inspection'         // 检测
  | 'packing'            // 包装
  | 'manual'             // 人工工位

// 外观层（看得见，可随便改）
export interface MachineAppearance {
  name: string       // 显示名
  color: string      // 画布颜色
  icon: string       // 图标标识
  model?: string     // 设备型号
  note?: string      // 设备功能 / 备注
}

// 参数层（参与计算，必须按模板填）
export interface MachineParams {
  cycleSec: number       // 节拍（秒/件）
  efficiency: number     // 设备效率 0~1
  yieldRate: number      // 良率 0~1
  bufferCapacity: number // 前缓存容量（件）
  uptimeHoursPerDay: number // 每日工作小时
}

// 2. 机器实例（产线工序节点）
export interface MachineNode {
  id: string
  kind: MachineKind
  appearance: MachineAppearance
  params: MachineParams
}

// ========== 3. 工序 ==========
// 线性工序：机器按顺序排成一条线
export interface Pipeline {
  id: string
  name: string
  nodes: MachineNode[] // 按工序顺序
}

// ========== 4. 工厂 ==========
export interface Factory {
  id: string
  name: string
  pipelines: Pipeline[]
}

// ========== 5. 物料 ==========
export interface Material {
  id: string
  name: string
  location: string       // 存放位置
  quantity: number       // 现有数量（件）
  unitCost: number       // 单价（元/件）
  inTransit: number      // 在途数量
  arriveDate: string     // 到货日 ISO
  isLegacy: boolean      // 是否旧料
  refundable: boolean    // 是否可退供应商
  salvageValue: number   // 残值（元/件，不可退部分回收）
}

// ========== 6. 订单 ==========
export interface Order {
  id: string
  quantity: number        // 订单总量（件）
  dueDate: string         // 交期 ISO
  completed: number       // 已完成（件）
  penaltyPerDay: number   // 拖期罚款（元/天）
  mixAllowed: boolean     // 新旧能不能混发
}

// ========== 7. 变更 ==========
export type ChangeType = 'version' | 'material' | 'process' | 'quality'

export interface Change {
  type: ChangeType
  forcedImmediate: boolean        // 是否强制立即执行（安全/法规/客户强制）
  newVersionReadyDate: string     // 新版本可投产日 ISO
  newVersionUnitCost: number      // 新版本单件成本
  newScrapRate: number            // 新版本不良率 0~1
  recallCostPerUnit: number       // 单件召回成本（旧料做成成品的质量风险）
  restartCost: number             // 切换重启成本（元）
  hourlyStoppageLoss: number      // 停线每小时损失（元/小时）
  description: string
}

// 决策输入（asOfDate 显式传入，绝不读系统时钟）
export interface DecisionInput {
  pipeline: Pipeline
  materials: Material[]
  order: Order
  change: Change
  asOfDate: string // ISO，当前日，由调用方传入
}

// ========== 8. 方案与结果 ==========
export type PlanKey = 'A' | 'B' | 'C'
// A: 立即停线
// B: 用完旧料再切
// C: 第N天再切（B的推广，N从0半天步长遍历取最优）

export interface PlanCostBreakdown {
  legacyScrapLoss: number   // 旧料报废净损失
  stoppageLoss: number      // 停线损失
  restartCost: number       // 重启成本
  delayPenalty: number      // 延期罚款
  qualityRiskCost: number   // 质量风险成本
  // 总成本 = 上述五项之和（方案里六项，其中"剩余旧料处理损失"并入 legacyScrapLoss）
  total: number
}

export interface PlanResult {
  key: PlanKey
  label: string
  switchDay: number        // 切换发生在第几天（A=0，B=旧料用光那天，C=最优那天）
  daysLate: number         // 相对交期延期天数
  cost: PlanCostBreakdown
}

// 敏感性：某参数 ±20% 后推荐会不会变
export interface SensitivityItem {
  param: string
  lowTotal: number   // -20% 后的总成本
  highTotal: number  // +20% 后的总成本
  recommendationFlips: boolean  // 推荐结论是否翻转
}

// 盈亏平衡点：旧料少于 X 件时继续做完更划算
export interface BreakEven {
  thresholdQuantity: number  // 临界旧料件数
  explanation: string        // 老板听得懂的说法
}

export type RiskLevel = 'high' | 'medium' | 'low'

export interface DecisionResult {
  plans: PlanResult[]                // A/B/(C)
  recommended: PlanKey
  savingVsNext: number               // 比次优省多少
  breakEven: BreakEven
  sensitivity: SensitivityItem[]
  riskLevel: RiskLevel
  riskSources: string[]              // 主要风险来源
  oneLineReason: string              // 可直接抄进审批单的理由
  assumptions: string[]              // 假设清单（标"估算"来源的）
  calcVersion: string                // 计算版本号
  snapshotId: string                 // 参数快照编号
}

// ========== 仿真状态（状态推进用） ==========
export type MachineStatus =
  | 'running'    // 蓝色在跑
  | 'idle'       // 灰色空闲
  | 'waiting'    // 黄色等料
  | 'blocked'    // 橙色堵塞
  | 'fault'      // 红色故障
  | 'changeover' // 紫色换型

export interface MachineRuntime {
  nodeId: string
  status: MachineStatus
  buffer: number        // 缓存里堆了几件
  passed: number        // 已经过多少件
}

export interface SimSnapshot {
  tSec: number                // 仿真时刻（秒）
  machines: MachineRuntime[]
  output: number              // 产线已产出成品
  bottleneckNodeId: string | null
  feedstockLeft: number       // 原料剩余
}
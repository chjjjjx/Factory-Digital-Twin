// 计算内核 3/3：状态推进（仿真层）
// 纯函数，确定性。倍速不进此处（由 UI 层控制调用频率），同一物理时长产出不变。
import type { MachineRuntime, MachineStatus, Pipeline, SimSnapshot } from './types'
import { bottleneck, lineGrossDaily } from './capacity'

// 初始化仿真状态
export function initSim(pipeline: Pipeline, feedstock: number): SimSnapshot {
  const machines: MachineRuntime[] = pipeline.nodes.map(n => ({
    nodeId: n.id,
    status: 'idle',
    buffer: 0,
    passed: 0
  }))
  return {
    tSec: 0,
    machines,
    output: 0,
    bottleneckNodeId: bottleneck(pipeline)?.id ?? null,
    feedstockLeft: feedstock
  }
}

// 推进一个物理时间步 dtSec。
// 连续流量模型：每节点每秒通过量 = 1/cycleSec * efficiency，受上游缓存与下游缓存容量限制。
export function step(state: SimSnapshot, pipeline: Pipeline, dtSec: number): SimSnapshot {
  if (pipeline.nodes.length === 0 || dtSec <= 0) return state

  const nodes = pipeline.nodes
  const machines = state.machines.map(m => ({ ...m }))
  let feedstock = state.feedstockLeft

  // 各节点本步通过量
  const flow = new Array<number>(nodes.length).fill(0)

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    const rate = n.params.cycleSec > 0 ? (1 / n.params.cycleSec) * n.params.efficiency : 0
    const want = rate * dtSec // 本步想通过多少

    // 上游可用：首节点取 feedstock，其余取上游 buffer
    const upstream = i === 0 ? feedstock : machines[i - 1].buffer
    // 下游剩余容量：末节点无下游限制，其余取下游 buffer 剩余空间
    const downCap = i === nodes.length - 1
      ? Infinity
      : (nodes[i + 1].params.bufferCapacity - machines[i + 1].buffer)

    const pass = Math.max(0, Math.min(want, upstream, downCap))
    flow[i] = pass

    if (i === 0) feedstock -= pass
    else machines[i - 1].buffer -= pass
    machines[i].buffer += pass
    machines[i].passed += pass
  }

  // 产出 = 末节点通过量
  const output = state.output + flow[nodes.length - 1]

  // 更新状态色
  for (let i = 0; i < nodes.length; i++) {
    const upstream = i === 0 ? feedstock : machines[i - 1].buffer
    const downFull = i < nodes.length - 1
      ? machines[i + 1].buffer >= nodes[i + 1].params.bufferCapacity
      : false
    let status: MachineStatus
    if (flow[i] > 0) status = 'running'
    else if (upstream <= 0) status = 'waiting'
    else if (downFull) status = 'blocked'
    else status = 'idle'
    machines[i].status = status
  }

  return {
    tSec: state.tSec + dtSec,
    machines,
    output,
    bottleneckNodeId: state.bottleneckNodeId,
    feedstockLeft: feedstock
  }
}

// 跑到稳态或指定时长，返回一系列快照（用于报告/图表，确定性）
export function runSim(pipeline: Pipeline, feedstock: number, totalSec: number, dtSec: number): SimSnapshot[] {
  const snaps: SimSnapshot[] = []
  let s = initSim(pipeline, feedstock)
  for (let t = 0; t < totalSec; t += dtSec) {
    s = step(s, pipeline, dtSec)
    snaps.push(s)
  }
  return snaps
}
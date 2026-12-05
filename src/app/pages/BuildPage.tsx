import { useEffect, useMemo, useRef, useState } from 'react'
import type { DecisionInput, MachineKind, MachineNode } from '../../core/types'
import { initSim } from '../../core/simulate'
import { makeNode } from '../lib/sampleData'
import { useSim } from '../lib/useSim'
import { demandDaily, lineLoad, lineMetrics } from '../lib/metrics'
import { fmtDuration, fmtInt, fmtPct } from '../lib/format'
import { ProductionLine, beltVisualRate } from '../components/ProductionLine'
import { CapacityCard } from '../components/CapacityCard'
import { ParamDrawer } from '../components/ParamDrawer'
import { Icon } from '../components/Icons'

type LineVersion = { id: number; label: string; input: DecisionInput }
const CHANGE_LABEL = { version: '版本切换', material: '物料替换', process: '工艺调整', quality: '质量整改' } as const

export function BuildPage({ input, update, versions }: {
  input: DecisionInput
  update: (p: Partial<DecisionInput>) => void
  versions: LineVersion[]
}) {
  const pipeline = input.pipeline
  const nodes = pipeline.nodes
  const feedstock = input.materials.filter(m => m.isLegacy).reduce((a, m) => a + m.quantity, 0)
  const sim = useSim(pipeline, feedstock)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [taktFactor, setTaktFactor] = useState(1)

  const metrics = useMemo(() => lineMetrics(pipeline), [pipeline])
  const load = useMemo(() => lineLoad(input), [input])
  const demand = useMemo(() => demandDaily(input), [input])

  const history = versions.slice(0, -1)
  const hasHistory = history.length > 0
  const currentRef = useRef<HTMLElement | null>(null)

  // 追加版本后直接滚到最新一条，避免新产线藏在历史线下面
  useEffect(() => {
    if (hasHistory) currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [hasHistory])

  const wip = sim.snap.machines.reduce((a, m) => a + m.buffer, 0)
  const blocked = sim.snap.machines.filter(m => m.status === 'blocked').length
  const waiting = sim.snap.machines.filter(m => m.status === 'waiting').length

  const patchPipeline = (next: MachineNode[]) => update({ pipeline: { ...pipeline, nodes: next } })

  const addNode = (kind: MachineKind) => {
    const lib = { stamping: '冲压', injection: '注塑', assembly: '装配', inspection: '检测', packing: '包装', manual: '人工' } as const
    const node = makeNode(kind, `${lib[kind]} ${nodes.length + 1}号`, '#3b82f6')
    patchPipeline([...nodes, node])
    setFocusId(node.id)
  }
  const removeNode = (id: string) => patchPipeline(nodes.filter(n => n.id !== id))
  const moveNode = (id: string, dir: -1 | 1) => {
    const idx = nodes.findIndex(n => n.id === id)
    const j = idx + dir
    if (idx < 0 || j < 0 || j >= nodes.length) return
    const next = [...nodes]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    patchPipeline(next)
  }
  const patchNode = (id: string, patch: Partial<MachineNode>) =>
    patchPipeline(nodes.map(n => (n.id === id ? { ...n, ...patch } : n)))
  const patchParam = (id: string, key: keyof MachineNode['params'], value: number) =>
    patchNode(id, { params: { ...nodes.find(n => n.id === id)!.params, [key]: value } })

  const applyTakt = () => {
    if (taktFactor === 1) return
    patchPipeline(nodes.map(n => ({
      ...n,
      params: { ...n.params, cycleSec: Math.max(0.5, Math.round(n.params.cycleSec * taktFactor * 10) / 10) },
    })))
    setTaktFactor(1)
  }

  const openStation = (id: string) => { setFocusId(id); setDrawerOpen(true) }

  const resetSim = () => {
    if (sim.snap.tSec > 0 && !window.confirm('重置会清空本次仿真进度，继续？')) return
    sim.reset()
  }

  const exportData = () => {
    const payload = {
      source: 'line-switch-decision',
      exportedForDate: input.asOfDate,
      pipeline: input.pipeline,
      order: input.order,
      materials: input.materials,
      change: input.change,
      snapshot: sim.snap,
      derived: {
        oee: metrics.oee,
        lineYield: metrics.yield,
        dailyCapacity: metrics.cap,
        bottleneck: metrics.bn?.appearance.name ?? null,
        demandDaily: demand,
        load: load,
      },
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `产线仿真_${input.asOfDate}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const suggestion = (() => {
    if (nodes.length === 0) return <>产线还没有工位。打开「编辑工位」，从机器库添加工序后即可开始仿真。</>
    if (metrics.bn && load !== null && load > 100) return <>订单日均需求 {fmtInt(demand)} 件，已高于合格日产能 {fmtInt(metrics.cap)} 件。建议延长工时或缩短瓶颈「{metrics.bn.appearance.name}」的节拍。</>
    if (metrics.bn) return <>建议：「{metrics.bn.appearance.name}」为瓶颈（{metrics.takt.toFixed(1)}s / {Math.round(load ?? 0)}%），缩短节拍或增加前缓存。</>
    return <>产线参数已就绪，点击左下角「发起仿真」查看状态推进。</>
  })()

  return (
    <>
      <div className={`dash${hasHistory ? ' has-compare' : ''}`}>
        <div className="dash-top">
          <section className="card config-card" aria-label="产线配置">
            <header className="card-hd">
              <h2>产线配置</h2>
              <button className="ghost-link" onClick={() => { setFocusId(null); setDrawerOpen(true) }}>
                <Icon name="sliders" size={14} /> 编辑工位
              </button>
            </header>

            <div className="kv">
              <span className="kv-label"><span className="kv-ico blue"><Icon name="layers" size={15} /></span>工序数量</span>
              <b>{nodes.length}</b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico blue"><Icon name="gauge" size={15} /></span>设备 OEE</span>
              <b title="按效率均值 × 综合良率估算">{nodes.length ? fmtPct(metrics.oee) : '—'}</b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico green"><Icon name="package" size={15} /></span>合格日产能</span>
              <b title="合格日产能 = 瓶颈工位毛产能 × 综合良率">{fmtInt(metrics.cap)} <em>件/天</em></b>
            </div>

            <div className="takt">
              <div className="takt-hd">
                <span>调整节拍</span>
                <b>×{taktFactor.toFixed(2)}</b>
              </div>
              <div className="takt-row">
                <input
                  type="range" min={0.6} max={1.4} step={0.01} value={taktFactor}
                  aria-label="整线节拍系数"
                  style={{ backgroundSize: `${((taktFactor - 0.6) / 0.8) * 100}% 100%` }}
                  onChange={e => setTaktFactor(+e.target.value)}
                />
                <button className="btn-primary sm" onClick={applyTakt} disabled={taktFactor === 1}>应用</button>
              </div>
              <p className="takt-hint">按系数缩放全部工位节拍，系数 &lt; 1 即提速</p>
            </div>
          </section>

          <div className="dash-top-mid" aria-hidden="true" />

          <section className="card status-card" aria-label="实时状态">
            <header className="card-hd">
              <h2>实时状态</h2>
              <span className={`live-badge${sim.running ? ' on' : ''}`}>
                <i /> {sim.running ? '仿真中' : sim.snap.tSec > 0 ? '已暂停' : '待开始'}
              </span>
            </header>

            <div className="kv">
              <span className="kv-label"><span className="kv-ico blue"><Icon name="boxes" size={15} /></span>在制品</span>
              <b>{fmtInt(wip)} <em>件</em></b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico blue"><Icon name="activity" size={15} /></span>累计产出</span>
              <b>{fmtInt(sim.snap.output)} <em>件</em></b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico green"><Icon name="check" size={15} /></span>综合良率</span>
              <b>{nodes.length ? fmtPct(metrics.yield, 1) : '—'}</b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico orange"><Icon name="alert" size={15} /></span>堵塞工位</span>
              <b>{blocked} <em>个</em></b>
            </div>
            <div className="kv">
              <span className="kv-label"><span className="kv-ico amber"><Icon name="clock" size={15} /></span>等料工位</span>
              <b>{waiting} <em>个</em></b>
            </div>

            <footer className="status-ft">
              <span>仿真时刻 {fmtDuration(sim.snap.tSec)}</span>
              <span>原料剩余 {fmtInt(sim.snap.feedstockLeft)}</span>
            </footer>
          </section>
        </div>

        <div className={`stage-wrap${hasHistory ? ' is-compare' : ''}`}>
          {sim.running && sim.speed >= 10 && (
            <div className={`stage-turbo${sim.speed >= 60 ? ' hot' : ''}`}>
              TURBO · 履带 ×{beltVisualRate(sim.speed)}
            </div>
          )}
          {hasHistory ? (
            <div className="stage-stack">
              {history.map(v => {
                const versionInput = v.input
                const m = lineMetrics(versionInput.pipeline)
                const l = lineLoad(versionInput)
                const feed = versionInput.materials.filter(x => x.isLegacy).reduce((a, x) => a + x.quantity, 0)
                const snap = initSim(versionInput.pipeline, feed)
                return (
                  <section className="stage-row original" key={v.id} aria-label={`${v.label} 历史只读`}>
                    <header className="stage-row-hd">
                      <span className="stage-row-title">
                        <i className="stage-dot" /> {v.label} <em>历史只读</em>
                      </span>
                      <span className="stage-row-meta">
                        瓶颈 {m.bn?.appearance.name ?? '—'} · 合格日产能 {fmtInt(m.cap)} 件/天 · 订单 {fmtInt(versionInput.order.quantity)} 件 · {CHANGE_LABEL[versionInput.change.type]}
                        {versionInput.pipeline.nodes.length > 6 && <span className="stage-row-note">可左右滑动</span>}
                        {sim.running && <span className="stage-row-note">履带 ×{beltVisualRate(sim.speed)}</span>}
                      </span>
                    </header>
                    <div className="stage-row-body">
                      <ProductionLine
                        nodes={versionInput.pipeline.nodes}
                        snap={snap}
                        bnId={m.bn?.id ?? null}
                        loadPct={l}
                        running={sim.running}
                        speed={sim.speed}
                        readOnly
                        readOnlyLabel="历史"
                        onSelect={() => {}}
                      />
                    </div>
                  </section>
                )
              })}

              <section className="stage-row current" aria-label="当前产线" ref={currentRef}>
                <header className="stage-row-hd">
                  <span className="stage-row-title">
                    <i className="stage-dot current" /> 版本 {versions.length} · 当前
                    <em>{sim.running ? '仿真中' : '可运行'}</em>
                  </span>
                  <span className="stage-row-meta">
                    瓶颈 {metrics.bn?.appearance.name ?? '—'} · 合格日产能 {fmtInt(metrics.cap)} 件/天 · 订单 {fmtInt(input.order.quantity)} 件 · {CHANGE_LABEL[input.change.type]}
                    {nodes.length > 6 && <span className="stage-row-note">可左右滑动</span>}
                    {hasHistory && <span className="stage-row-note">仿真控制在左下角</span>}
                    {sim.running && <span className="stage-row-note">履带 ×{beltVisualRate(sim.speed)}</span>}
                  </span>
                </header>
                <div className="stage-row-body">
                  <ProductionLine
                    nodes={nodes}
                    snap={sim.snap}
                    bnId={metrics.bn?.id ?? null}
                    loadPct={load}
                    running={sim.running}
                    speed={sim.speed}
                    onSelect={openStation}
                  />
                </div>
                {nodes.length === 0 && (
                  <p className="stage-row-empty">当前产线已清空，点右上「编辑工位」添加工序。</p>
                )}
              </section>
            </div>
          ) : (
            <ProductionLine
              nodes={nodes}
              snap={sim.snap}
              bnId={metrics.bn?.id ?? null}
              loadPct={load}
              running={sim.running}
              onSelect={openStation}
            />
          )}
          {nodes.length === 0 && !hasHistory && (
            <div className="stage-empty">
              <p>还没有工位</p>
              <button className="btn-primary sm" onClick={() => { setFocusId(null); setDrawerOpen(true) }}>
                <Icon name="plus" size={15} /> 添加工序
              </button>
            </div>
          )}
          {nodes.length > 6 && !hasHistory && <p className="stage-scroll-hint">产线较长，可左右滑动查看</p>}
        </div>

        <div className="dash-bottom">
          <div className="actionbar">
            {sim.running ? (
              <button className="btn-primary" onClick={() => sim.setRunning(false)}>
                <Icon name="pause" size={16} /> 暂停
              </button>
            ) : (
              <>
                <button className="btn-primary" onClick={() => sim.setRunning(true)} disabled={nodes.length === 0}>
                  <Icon name="play" size={16} /> {sim.snap.tSec > 0 ? '继续仿真' : '发起仿真'}
                </button>
                <button className="btn" disabled>
                  <Icon name="pause" size={16} /> 暂停
                </button>
              </>
            )}
            <button className="btn" onClick={resetSim}>
              <Icon name="reset" size={16} /> 重置
            </button>
            <button className="btn" onClick={exportData} disabled={nodes.length === 0}>
              <Icon name="download" size={16} /> 导出数据
            </button>
            <div className="speed" role="group" aria-label="仿真倍速">
              <span>倍速</span>
              {[1, 10, 60].map(s => (
                <button key={s} className={sim.speed === s ? 'on' : ''} onClick={() => sim.setSpeed(s)} aria-pressed={sim.speed === s}>
                  {s}x
                </button>
              ))}
              <span className="speed-note">履带 ×{beltVisualRate(sim.speed)}</span>
            </div>
          </div>

          <div className="suggestion" role="note">
            <span className="suggestion-ico"><Icon name="bulb" size={19} /></span>
            <p>{suggestion}</p>
          </div>

          <section className="card capacity-card" aria-label="产能负荷">
            <header>
              <h2>产能负荷</h2>
              <span title="整线负荷 = 订单日均需求 ÷ 合格日产能">负荷 {load === null ? '—' : Math.round(load)}% · 件/天</span>
            </header>
            <CapacityCard nodes={nodes} demand={demand} bnId={metrics.bn?.id ?? null} load={load} />
            <div className="cap-legend">
              <span><i className="lg-ok" />工位毛产能</span>
              <span><i className="lg-hot" />瓶颈</span>
              <span><i className="lg-demand" />日均需求 {fmtInt(demand)}</span>
            </div>
          </section>
        </div>
      </div>

      <ParamDrawer
        open={drawerOpen}
        focusId={focusId}
        nodes={nodes}
        onClose={() => setDrawerOpen(false)}
        onAdd={addNode}
        onRemove={removeNode}
        onMove={moveNode}
        onPatchName={(id, name) => patchNode(id, { appearance: { ...nodes.find(n => n.id === id)!.appearance, name } })}
        onPatchParam={patchParam}
      />
    </>
  )
}

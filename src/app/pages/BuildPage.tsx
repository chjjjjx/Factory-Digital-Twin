import { useMemo, useState } from 'react'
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
const ST_LABEL = { running: '运行中', waiting: '等料', blocked: '堵塞', fault: '故障', changeover: '换型', idle: '空闲' } as const
const ST_COLOR = { running: '#16a34a', waiting: '#d99a00', blocked: '#f97316', fault: '#e5484d', changeover: '#8b5cf6', idle: '#8a94a6' } as const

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
  const [drawerFocusId, setDrawerFocusId] = useState<string | null>(null)
  const [taktFactor, setTaktFactor] = useState(1)
  const [night, setNight] = useState(false)
  const [baselineId, setBaselineId] = useState<number | null>(null)
  const [comparePos, setComparePos] = useState(50)
  const [stageFocusId, setStageFocusId] = useState<string | null>(null)

  const metrics = useMemo(() => lineMetrics(pipeline), [pipeline])
  const load = useMemo(() => lineLoad(input), [input])
  const demand = useMemo(() => demandDaily(input), [input])

  const baseline = baselineId === null ? null : versions.find(v => v.id === baselineId) ?? null
  const baselineMetrics = useMemo(() => baseline ? lineMetrics(baseline.input.pipeline) : null, [baseline])
  const baselineLoad = useMemo(() => baseline ? lineLoad(baseline.input) : null, [baseline])
  const baselineSnap = useMemo(() => {
    if (!baseline) return null
    const feed = baseline.input.materials.filter(x => x.isLegacy).reduce((a, x) => a + x.quantity, 0)
    return initSim(baseline.input.pipeline, feed)
  }, [baseline])
  const compare = !!baseline

  const focusNode = stageFocusId ? nodes.find(n => n.id === stageFocusId) ?? null : null
  const focusRt = stageFocusId ? sim.snap.machines.find(m => m.nodeId === stageFocusId) ?? null : null
  const focusWarn = !!focusRt && focusRt.status === 'running' && load !== null && load > 0
  const focusStatus = focusRt?.status ?? 'idle'
  const focusLabel = focusWarn ? '预警' : ST_LABEL[focusStatus]
  const focusColor = focusWarn ? '#e5484d' : ST_COLOR[focusStatus]

  const wip = sim.snap.machines.reduce((a, m) => a + m.buffer, 0)
  const blocked = sim.snap.machines.filter(m => m.status === 'blocked').length
  const waiting = sim.snap.machines.filter(m => m.status === 'waiting').length

  const patchPipeline = (next: MachineNode[]) => update({ pipeline: { ...pipeline, nodes: next } })

  const addNode = (kind: MachineKind) => {
    const lib = { stamping: '冲压', injection: '注塑', assembly: '装配', inspection: '检测', packing: '包装', manual: '人工' } as const
    const node = makeNode(kind, `${lib[kind]} ${nodes.length + 1}号`, '#3b82f6')
    patchPipeline([...nodes, node])
    setDrawerFocusId(node.id)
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

  const focusStation = (id: string) => {
    setStageFocusId(id)
    setBaselineId(null)
    setDrawerOpen(false)
  }
  const editFocus = () => {
    if (!stageFocusId) return
    setDrawerFocusId(stageFocusId)
    setDrawerOpen(true)
  }
  const selectVersion = (v: LineVersion, isCurrent: boolean) => {
    setStageFocusId(null)
    if (isCurrent) { setBaselineId(null); return }
    setBaselineId(v.id)
    setComparePos(50)
  }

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
      <div className="dash">
        <div className="dash-top">
          <section className="card config-card" aria-label="产线配置">
            <header className="card-hd">
              <h2>产线配置</h2>
              <button className="ghost-link" onClick={() => { setDrawerFocusId(null); setDrawerOpen(true) }}>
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

        <div className="stage-wrap">
          <div className={`stage-shell${night ? ' sim-night' : ''}`}>
            <div className="stage-bar">
              <div className="stage-bar-info">
                <span className="stage-bar-title">
                  <i className={`stage-live${sim.running ? ' on' : ''}`} />
                  {focusNode
                    ? <>聚焦 · {focusNode.appearance.name}</>
                    : compare && baseline
                      ? <>{baseline.label} ↔ 当前</>
                      : <>当前产线 · 版本 {versions.length}</>}
                </span>
                <span className="stage-bar-meta">
                  {focusNode
                    ? <>状态 {focusLabel} · 节拍 {focusNode.params.cycleSec}s · 缓存 {focusRt?.buffer ?? 0}/{focusNode.params.bufferCapacity}</>
                    : compare && baseline && baselineMetrics
                      ? <>合格日产能 {fmtInt(baselineMetrics.cap)} → {fmtInt(metrics.cap)} 件/天 · 订单 {fmtInt(baseline.input.order.quantity)} → {fmtInt(input.order.quantity)} 件 · 拖动滑杆对比</>
                      : <>瓶颈 {metrics.bn?.appearance.name ?? '—'} · 合格日产能 {fmtInt(metrics.cap)} 件/天 · 订单 {fmtInt(input.order.quantity)} 件 · {CHANGE_LABEL[input.change.type]}</>}
                </span>
              </div>
              <div className="stage-bar-actions">
                {focusNode && <button className="stage-bar-btn" onClick={() => setStageFocusId(null)}>返回全景</button>}
                {compare && <button className="stage-bar-btn" onClick={() => setBaselineId(null)}>退出对比</button>}
                {sim.running && <span className="stage-bar-note">履带 ×{beltVisualRate(sim.speed)}</span>}
                <button className={`stage-night-toggle${night ? ' on' : ''}`} onClick={() => setNight(v => !v)} aria-pressed={night}>
                  <Icon name="bulb" size={14} /> {night ? '日间' : '夜班'}
                </button>
              </div>
            </div>

            <div className={`stage-canvas${night ? ' night' : ''}${compare ? ' is-compare' : ''}`}>
              {sim.running && sim.speed >= 10 && (
                <div className={`stage-turbo${sim.speed >= 60 ? ' hot' : ''}`}>
                  TURBO · 履带 ×{beltVisualRate(sim.speed)}
                </div>
              )}

              <div className="stage-layer current" style={compare ? { clipPath: `inset(0 0 0 ${comparePos}%)` } : undefined}>
                <ProductionLine
                  nodes={nodes}
                  snap={sim.snap}
                  bnId={metrics.bn?.id ?? null}
                  loadPct={load}
                  running={sim.running}
                  speed={sim.speed}
                  focusId={stageFocusId}
                  onSelect={focusStation}
                />
              </div>

              {compare && baseline && baselineSnap && baselineMetrics && (
                <div className="stage-layer base" style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}>
                  <ProductionLine
                    nodes={baseline.input.pipeline.nodes}
                    snap={baselineSnap}
                    bnId={baselineMetrics.bn?.id ?? null}
                    loadPct={baselineLoad}
                    running={false}
                    readOnly
                    readOnlyLabel="历史"
                    onSelect={() => {}}
                  />
                </div>
              )}

              {compare && <div className="stage-split" style={{ left: `${comparePos}%` }}><span /></div>}

              {focusNode && (
                <aside className={`stage-focus-hud${night ? ' night' : ''}`}>
                  <header>
                    <span>工位聚焦</span>
                    <button className="icon-btn sm" onClick={() => setStageFocusId(null)} aria-label="返回全景">
                      <Icon name="close" size={14} />
                    </button>
                  </header>
                  <div className="focus-name"><i style={{ background: focusNode.appearance.color }} /> {focusNode.appearance.name}</div>
                  <div className={`focus-status${focusWarn ? ' warn' : ''}`}><i style={{ background: focusColor }} /> {focusLabel}</div>
                  <div className="focus-grid">
                    <span>节拍 <b>{focusNode.params.cycleSec}s</b></span>
                    <span>缓存 <b>{focusRt?.buffer ?? 0}/{focusNode.params.bufferCapacity}</b></span>
                    <span>效率 <b>{fmtPct(focusNode.params.efficiency)}</b></span>
                    <span>良率 <b>{fmtPct(focusNode.params.yieldRate)}</b></span>
                  </div>
                  <button className="btn-primary sm focus-edit" onClick={editFocus}>编辑参数</button>
                </aside>
              )}

              {nodes.length === 0 && (
                <div className="stage-empty">
                  <p>还没有工位</p>
                  <button className="btn-primary sm" onClick={() => { setDrawerFocusId(null); setDrawerOpen(true) }}>
                    <Icon name="plus" size={15} /> 添加工序
                  </button>
                </div>
              )}
            </div>

            <div className="stage-deck">
              {compare && baseline && baselineMetrics && (
                <div className="stage-compare-bar">
                  <span className="compare-end">{baseline.label}</span>
                  <input
                    type="range" min={0} max={100} value={comparePos}
                    onChange={e => setComparePos(+e.target.value)}
                    aria-label="版本对比滑杆"
                    className="compare-range"
                  />
                  <span className="compare-end">当前</span>
                  <span className="compare-delta">日产能 {fmtInt(baselineMetrics.cap)} → {fmtInt(metrics.cap)}</span>
                </div>
              )}

              <div className="version-strip" aria-label="产线版本胶片">
                <span className="version-strip-label"><Icon name="layers" size={13} /> 版本胶片</span>
                <div className="version-strip-track">
                  {versions.map((v, i) => {
                    const isCurrent = i === versions.length - 1
                    const active = compare ? baselineId === v.id : isCurrent
                    return (
                      <button
                        key={v.id}
                        className={`version-card${active ? ' active' : ''}${isCurrent ? ' current' : ''}`}
                        onClick={() => selectVersion(v, isCurrent)}
                        aria-pressed={active}
                      >
                        <span className="version-card-top">
                          <b>{v.label}</b>
                          <em>{isCurrent ? '当前' : '只读'}</em>
                        </span>
                        <span className="version-mini">
                          {v.input.pipeline.nodes.map(n => <i key={n.id} style={{ background: n.appearance.color }} />)}
                        </span>
                        <span className="version-card-meta">{v.input.pipeline.nodes.length} 工位 · 订单 {fmtInt(v.input.order.quantity)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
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
        focusId={drawerFocusId}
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

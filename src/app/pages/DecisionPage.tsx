import { useEffect, useMemo, useState } from 'react'
import type { DecisionInput, MachineKind, PlanResult } from '../../core/types'
import { computeDecision } from '../../core/cost'
import { CostCurve } from '../components/CostCurve'
import { Icon } from '../components/Icons'
import { MACHINE_LIBRARY, makeNode } from '../lib/sampleData'
import { fmtDateShort, fmtDay, fmtInt, fmtPct, fmtSwitchAt } from '../lib/format'
import { lineMetrics, sensitivityLabel } from '../lib/metrics'

const COST_LABELS: { key: keyof PlanResult['cost']; label: string }[] = [
  { key: 'legacyScrapLoss', label: '旧料报废净损失' },
  { key: 'stoppageLoss', label: '停线损失' },
  { key: 'restartCost', label: '重启成本' },
  { key: 'delayPenalty', label: '延期罚款' },
  { key: 'qualityRiskCost', label: '质量风险成本' },
  { key: 'total', label: '总成本' },
]

const RISK_LABEL = { high: '高', medium: '中', low: '低' } as const

function num(value: string, fallback: number) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function cloneInput(value: DecisionInput): DecisionInput {
  return JSON.parse(JSON.stringify(value)) as DecisionInput
}

export function DecisionPage({ mode, input, baseline, onRebase, onOpenReport, onDirtyChange, onSaveDraft, onSaveAndBuild }: {
  mode: 'initiate' | 'compare'
  input: DecisionInput
  baseline: DecisionInput
  onRebase: () => void
  onOpenReport: () => void
  onDirtyChange: (dirty: boolean) => void
  onSaveDraft: (next: DecisionInput) => void
  onSaveAndBuild: (next: DecisionInput) => void
}) {
  const [draft, setDraft] = useState<DecisionInput>(() => cloneInput(input))
  const [copied, setCopied] = useState(false)
  const [addKind, setAddKind] = useState<MachineKind>('lathe')
  const [takt, setTakt] = useState(1)
  const result = useMemo(() => computeDecision(input), [input])
  const bestKey = result.recommended
  const best = result.plans.find(p => p.key === bestKey)!
  const m = draft.materials[0]
  const o = draft.order
  const c = draft.change
  const savedC = input.change
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(input), [draft, input])

  useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange(false), [onDirtyChange])
  useEffect(() => {
    if (!dirty) return
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const readyOffset = Math.max(0, (Date.parse(savedC.newVersionReadyDate) - Date.parse(input.asOfDate)) / 86400000 || 0)
  const beforeReady = best.switchDay < readyOffset - 1e-9
  const savingPct = best.cost.total + result.savingVsNext > 0
    ? Math.round((result.savingVsNext / (best.cost.total + result.savingVsNext)) * 100)
    : 0

  const baseM = baseline.materials[0] ?? m
  const baseO = baseline.order
  const baseC = baseline.change
  const compareRows = [
    { label: '旧料量', full: '旧料数量', old: fmtInt(baseM.quantity), now: fmtInt(m.quantity), changed: baseM.quantity !== m.quantity },
    { label: '旧料价', full: '旧料单价', old: `¥${fmtInt(baseM.unitCost)}`, now: `¥${fmtInt(m.unitCost)}`, changed: baseM.unitCost !== m.unitCost },
    { label: '订单量', full: '订单量', old: fmtInt(baseO.quantity), now: fmtInt(o.quantity), changed: baseO.quantity !== o.quantity },
    { label: '交期', full: '交期', old: fmtDateShort(baseO.dueDate), now: fmtDateShort(o.dueDate), changed: baseO.dueDate !== o.dueDate },
    { label: '罚款', full: '拖期罚款（元/天）', old: `¥${fmtInt(baseO.penaltyPerDay)}`, now: `¥${fmtInt(o.penaltyPerDay)}`, changed: baseO.penaltyPerDay !== o.penaltyPerDay },
    { label: '可投产', full: '新版本可投产日', old: fmtDateShort(baseC.newVersionReadyDate), now: fmtDateShort(c.newVersionReadyDate), changed: baseC.newVersionReadyDate !== c.newVersionReadyDate },
    { label: '不良率', full: '新版本不良率', old: fmtPct(baseC.newScrapRate, 1), now: fmtPct(c.newScrapRate, 1), changed: baseC.newScrapRate !== c.newScrapRate },
    { label: '停线', full: '停线损失（元/小时）', old: `¥${fmtInt(baseC.hourlyStoppageLoss)}`, now: `¥${fmtInt(c.hourlyStoppageLoss)}`, changed: baseC.hourlyStoppageLoss !== c.hourlyStoppageLoss },
  ]
  const changedCount = compareRows.filter(r => r.changed).length
  const savedLineChanged = useMemo(
    () => JSON.stringify(input.pipeline) !== JSON.stringify(baseline.pipeline),
    [input.pipeline, baseline.pipeline],
  )
  const baseLineMetrics = useMemo(() => lineMetrics(baseline.pipeline), [baseline.pipeline])
  const savedLineMetrics = useMemo(() => lineMetrics(input.pipeline), [input.pipeline])
  const totalChanges = changedCount + (savedLineChanged ? 1 : 0)

  const setMat = (patch: Partial<typeof m>) => setDraft(prev => ({ ...prev, materials: [{ ...prev.materials[0], ...patch }] }))
  const setOrd = (patch: Partial<typeof o>) => setDraft(prev => ({ ...prev, order: { ...prev.order, ...patch } }))
  const setChg = (patch: Partial<typeof c>) => setDraft(prev => ({ ...prev, change: { ...prev.change, ...patch } }))

  const saveDraft = () => {
    if (!dirty || draft.pipeline.nodes.length === 0) return
    onSaveDraft(draft)
  }
  const resetDraft = () => setDraft(cloneInput(input))

  const draftMetrics = useMemo(() => lineMetrics(draft.pipeline), [draft.pipeline])
  const setDraftNodes = (nodes: typeof draft.pipeline.nodes) =>
    setDraft(prev => ({ ...prev, pipeline: { ...prev.pipeline, nodes } }))
  const addStation = () => {
    const labels: Record<MachineKind, string> = {
      lathe: '普通车床', cncLathe: '数控车床', milling: '万能铣床',
      surfaceGrinder: '平面磨床', cylindricalGrinder: '外圆磨床', internalGrinder: '内圆磨床',
      verticalGrinder: '立磨', hobbing: '滚齿机', gearGrinding: '磨齿机', gearInspection: '齿轮检测仪',
      stamping: '冲压', injection: '注塑', assembly: '装配',
      inspection: '检测', packing: '包装', manual: '人工',
    }
    const node = makeNode(addKind, `${labels[addKind]} ${draft.pipeline.nodes.length + 1}号`)
    setDraftNodes([...draft.pipeline.nodes, node])
  }
  const removeStation = (id: string) => setDraftNodes(draft.pipeline.nodes.filter(n => n.id !== id))
  const moveStation = (id: string, dir: -1 | 1) => {
    const idx = draft.pipeline.nodes.findIndex(n => n.id === id)
    const j = idx + dir
    if (idx < 0 || j < 0 || j >= draft.pipeline.nodes.length) return
    const next = [...draft.pipeline.nodes]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setDraftNodes(next)
  }
  const patchStationParam = (id: string, key: 'cycleSec' | 'efficiency' | 'yieldRate' | 'bufferCapacity' | 'uptimeHoursPerDay', value: number) => {
    setDraftNodes(draft.pipeline.nodes.map(n => n.id === id ? { ...n, params: { ...n.params, [key]: value } } : n))
  }
  const renameStation = (id: string, name: string) => {
    setDraftNodes(draft.pipeline.nodes.map(n => n.id === id ? { ...n, appearance: { ...n.appearance, name } } : n))
  }
  const renameModel = (id: string, model: string) => {
    setDraftNodes(draft.pipeline.nodes.map(n => n.id === id ? { ...n, appearance: { ...n.appearance, model } } : n))
  }
  const applyTakt = () => {
    if (!Number.isFinite(takt) || takt <= 0 || takt === 1) return
    setDraftNodes(draft.pipeline.nodes.map(n => ({
      ...n,
      params: { ...n.params, cycleSec: Math.max(0.5, Math.round(n.params.cycleSec * takt * 10) / 10) },
    })))
    setTakt(1)
  }

  const copyReason = async () => {
    try {
      await navigator.clipboard.writeText(result.oneLineReason)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={`decision ${mode === 'initiate' ? 'initiate-page' : 'compare-page'}`}>
      {mode === 'initiate' ? (
        <>
          <div className="page-head">
            <div>
              <p className="eyebrow">变更类型 · {{ version: '版本切换', material: '物料替换', process: '工艺调整', quality: '质量整改' }[savedC.type]}</p>
              <h2 className="page-title">变更决策</h2>
              <p className="page-sub">按成本最优给出切换时点，附敏感性、盈亏平衡和可抄进审批单的理由。</p>
            </div>
            <div className="page-head-meta">
              <span className="meta-chip"><Icon name="clock" size={14} /> 计算基准日 {input.asOfDate}</span>
              <span className="meta-chip"><Icon name="check" size={14} /> 新版可投产 {fmtDateShort(savedC.newVersionReadyDate)}</span>
            </div>
          </div>

          {dirty && (
            <div className="draft-banner" role="status">
              <Icon name="alert" size={15} />
              <span>发起页有未保存的修改，第三块「变更对比」仍显示已保存参数的结果；保存后再对比。</span>
            </div>
          )}

          <div className="initiate-workbench">
            <section className="card line-builder" aria-label="产线工位配置">
              <header className="line-builder-hd">
                <div>
                  <h2>产线工位</h2>
                  <p>发起前可增删工位、改节拍与参数；一键发起后进入仿真台。</p>
                </div>
                <div className="line-builder-tools">
                  <select value={addKind} onChange={e => setAddKind(e.target.value as MachineKind)} aria-label="选择要添加的工序类型">
                    {MACHINE_LIBRARY.map(m => <option key={m.kind} value={m.kind}>{m.label}</option>)}
                  </select>
                  <button className="btn" onClick={addStation}><Icon name="plus" size={14} /> 添加工序</button>
                  <span className="line-takt">
                    整线节拍
                    <input
                      type="number" min={0.6} max={1.4} step={0.01} value={takt}
                      aria-label="整线节拍系数"
                      onChange={e => setTakt(+e.target.value)}
                    />
                    ×
                    <button className="btn" onClick={applyTakt} disabled={takt === 1}>应用</button>
                  </span>
                </div>
              </header>

              <div className="line-table-wrap">
                <table className="line-table">
                  <thead>
                    <tr>
                      <th>工序</th>
                      <th>节拍 <em>s/件</em></th>
                      <th>效率</th>
                      <th>良率</th>
                      <th>缓存 <em>件</em></th>
                      <th>日工时 <em>h</em></th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.pipeline.nodes.map((n, i) => (
                      <tr key={n.id}>
                        <td>
                          <div className="lt-name">
                            <span className="lt-dot" style={{ background: n.appearance.color }} />
                            <input value={n.appearance.name} onChange={e => renameStation(n.id, e.target.value)} aria-label="工序名称" />
                          </div>
                          <input
                            className="lt-model-input"
                            value={n.appearance.model ?? ''}
                            placeholder="设备型号可改"
                            aria-label="设备型号"
                            onChange={e => renameModel(n.id, e.target.value)}
                          />
                        </td>
                        <td>
                          <input type="number" min={0.5} step={0.5} value={n.params.cycleSec} aria-label="节拍"
                            onChange={e => e.target.value !== '' && patchStationParam(n.id, 'cycleSec', Math.min(3600, Math.max(0.5, +e.target.value)))} />
                        </td>
                        <td>
                          <input type="number" min={0.05} max={1} step={0.01} value={n.params.efficiency} aria-label="效率"
                            onChange={e => e.target.value !== '' && patchStationParam(n.id, 'efficiency', Math.min(1, Math.max(0.05, +e.target.value)))} />
                        </td>
                        <td>
                          <input type="number" min={0.05} max={1} step={0.01} value={n.params.yieldRate} aria-label="良率"
                            onChange={e => e.target.value !== '' && patchStationParam(n.id, 'yieldRate', Math.min(1, Math.max(0.05, +e.target.value)))} />
                        </td>
                        <td>
                          <input type="number" min={1} step={10} value={n.params.bufferCapacity} aria-label="缓存"
                            onChange={e => e.target.value !== '' && patchStationParam(n.id, 'bufferCapacity', Math.max(1, +e.target.value))} />
                        </td>
                        <td>
                          <input type="number" min={1} max={24} step={1} value={n.params.uptimeHoursPerDay} aria-label="日工时"
                            onChange={e => e.target.value !== '' && patchStationParam(n.id, 'uptimeHoursPerDay', Math.min(24, Math.max(1, +e.target.value)))} />
                        </td>
                        <td>
                          <div className="lt-ops">
                            <button className="icon-btn sm" onClick={() => moveStation(n.id, -1)} disabled={i === 0} aria-label="上移"><Icon name="up" size={13} /></button>
                            <button className="icon-btn sm" onClick={() => moveStation(n.id, 1)} disabled={i === draft.pipeline.nodes.length - 1} aria-label="下移"><Icon name="down" size={13} /></button>
                            <button className="icon-btn sm danger" onClick={() => removeStation(n.id)} aria-label="删除"><Icon name="close" size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {draft.pipeline.nodes.length === 0 && (
                  <p className="line-table-empty">还没有工位，从上方选择类型后点「添加工序」。</p>
                )}
              </div>

              <footer className="line-builder-ft">
                <span>
                  {draft.pipeline.nodes.length} 工序 · 瓶颈 {draftMetrics.bn?.appearance.name ?? '—'} · 合格日产能 {fmtInt(draftMetrics.cap)} 件/天
                </span>
                <button className="btn-primary line-start" onClick={() => onSaveAndBuild(draft)} disabled={draft.pipeline.nodes.length === 0}>
                  <Icon name="play" size={16} /> 一键发起
                </button>
              </footer>
            </section>

            <aside className="card params-card">
          <header className="card-hd">
            <h2>决策参数</h2>
            <span className="card-hd-note">确认保存后重算</span>
          </header>

          <div className="params-body">
            <section className="param-section">
              <h3>基准日</h3>
              <label className="field">
                <span>当前日期</span>
                <input type="date" value={draft.asOfDate} onChange={e => setDraft(prev => ({ ...prev, asOfDate: e.target.value }))} />
              </label>
            </section>

            <section className="param-section">
              <h3>旧料</h3>
              <div className="field-grid">
                <label className="field span-2">
                  <span>名称</span>
                  <input defaultValue={m.name} onBlur={e => e.target.value && setMat({ name: e.target.value })} />
                </label>
                <label className="field">
                  <span>数量（件）</span>
                  <input type="number" defaultValue={m.quantity} onChange={e => e.target.value !== '' && setMat({ quantity: num(e.target.value, m.quantity) })} />
                </label>
                <label className="field">
                  <span>单价（元）</span>
                  <input type="number" defaultValue={m.unitCost} onChange={e => e.target.value !== '' && setMat({ unitCost: num(e.target.value, m.unitCost) })} />
                </label>
                <label className="field">
                  <span>残值（元）</span>
                  <input type="number" defaultValue={m.salvageValue} onChange={e => e.target.value !== '' && setMat({ salvageValue: num(e.target.value, m.salvageValue) })} />
                </label>
                <label className="field">
                  <span>可否退供应商</span>
                  <select value={m.refundable ? '1' : '0'} onChange={e => setMat({ refundable: e.target.value === '1' })}>
                    <option value="0">不可退</option><option value="1">可退</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="param-section">
              <h3>订单</h3>
              <div className="field-grid">
                <label className="field">
                  <span>订单量（件）</span>
                  <input type="number" defaultValue={o.quantity} onChange={e => e.target.value !== '' && setOrd({ quantity: num(e.target.value, o.quantity) })} />
                </label>
                <label className="field">
                  <span>已完成（件）</span>
                  <input type="number" defaultValue={o.completed} onChange={e => e.target.value !== '' && setOrd({ completed: num(e.target.value, o.completed) })} />
                </label>
                <label className="field span-2">
                  <span>交期</span>
                  <input type="date" value={o.dueDate} onChange={e => setOrd({ dueDate: e.target.value })} />
                </label>
                <label className="field">
                  <span>拖期罚款（元/天）</span>
                  <input type="number" defaultValue={o.penaltyPerDay} onChange={e => e.target.value !== '' && setOrd({ penaltyPerDay: num(e.target.value, o.penaltyPerDay) })} />
                </label>
                <label className="field">
                  <span>新旧可混发</span>
                  <select value={o.mixAllowed ? '1' : '0'} onChange={e => setOrd({ mixAllowed: e.target.value === '1' })}>
                    <option value="0">不可混发</option><option value="1">可混发</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="param-section">
              <h3>变更</h3>
              <div className="field-grid">
                <label className="field">
                  <span>类型</span>
                  <select value={c.type} onChange={e => setChg({ type: e.target.value as typeof c.type })}>
                    <option value="version">版本</option><option value="material">物料</option>
                    <option value="process">工艺</option><option value="quality">质量</option>
                  </select>
                </label>
                <label className="field">
                  <span>强制立即执行</span>
                  <select value={c.forcedImmediate ? '1' : '0'} onChange={e => setChg({ forcedImmediate: e.target.value === '1' })}>
                    <option value="0">否</option><option value="1">是（硬约束）</option>
                  </select>
                </label>
                <label className="field span-2">
                  <span>新版本可投产日</span>
                  <input type="date" value={c.newVersionReadyDate} onChange={e => setChg({ newVersionReadyDate: e.target.value })} />
                </label>
                <label className="field">
                  <span>新版本不良率</span>
                  <input type="number" step="0.01" defaultValue={c.newScrapRate} onChange={e => e.target.value !== '' && setChg({ newScrapRate: num(e.target.value, c.newScrapRate) })} />
                </label>
                <label className="field">
                  <span>单件召回成本（元）</span>
                  <input type="number" defaultValue={c.recallCostPerUnit} onChange={e => e.target.value !== '' && setChg({ recallCostPerUnit: num(e.target.value, c.recallCostPerUnit) })} />
                </label>
                <label className="field">
                  <span>重启成本（元）</span>
                  <input type="number" defaultValue={c.restartCost} onChange={e => e.target.value !== '' && setChg({ restartCost: num(e.target.value, c.restartCost) })} />
                </label>
                <label className="field">
                  <span>停线每小时损失（元）</span>
                  <input type="number" defaultValue={c.hourlyStoppageLoss} onChange={e => e.target.value !== '' && setChg({ hourlyStoppageLoss: num(e.target.value, c.hourlyStoppageLoss) })} />
                </label>
              </div>
            </section>
          </div>

          <footer className="params-actions">
            <span className={`params-state${dirty ? ' dirty' : ''}`}>
              {dirty ? '有未保存修改' : '参数已保存'}
            </span>
            <button className="btn" onClick={resetDraft} disabled={!dirty}>撤销</button>
            <button className="btn-primary sm" onClick={saveDraft} disabled={!dirty || draft.pipeline.nodes.length === 0}>确认保存</button>
          </footer>
        </aside>
          </div>
        </>
      ) : (
        <>
          <div className="page-head">
            <div>
              <p className="eyebrow">变更对比 · {totalChanges ? `已保存 ${totalChanges} 项变化` : '与初始一致'}</p>
              <h2 className="page-title">变更对比</h2>
              <p className="page-sub">对比 A/B/C 方案的成本、切换时点与风险，附敏感性、盈亏平衡和可抄进审批单的理由。</p>
            </div>
            <div className="page-head-meta">
              <span className="meta-chip"><Icon name="clock" size={14} /> 计算基准日 {input.asOfDate}</span>
              <span className="meta-chip"><Icon name="check" size={14} /> 新版可投产 {fmtDateShort(savedC.newVersionReadyDate)}</span>
              <button className="btn report-link" onClick={onOpenReport}>
                <Icon name="chart" size={15} /> 查看报告
              </button>
            </div>
          </div>

          <div className="compare-layout">
            <aside className="card compare-panel" aria-label="参数变更对照">
              <header className="compare-panel-hd">
                <div>
                  <p className="eyebrow">变更对照</p>
                  <h3>参数原值 vs 当前</h3>
                </div>
                <span className={`compare-badge${totalChanges ? ' changed' : ''}`}>
                  {totalChanges ? `已保存 ${totalChanges} 项` : '未修改'}
                </span>
              </header>
              <div className={`compare-line${savedLineChanged ? ' changed' : ''}`}>
                <div className="compare-line-hd">
                  <span>产线</span>
                  {savedLineChanged && <em>有改动</em>}
                </div>
                <div className="compare-line-row">
                  <span>工序</span><b>{baseline.pipeline.nodes.length} → {input.pipeline.nodes.length}</b>
                </div>
                <div className="compare-line-row">
                  <span>瓶颈</span><b>{baseLineMetrics.bn?.appearance.name ?? '—'} → {savedLineMetrics.bn?.appearance.name ?? '—'}</b>
                </div>
                <div className="compare-line-row">
                  <span>日产能</span><b>{fmtInt(baseLineMetrics.cap)} → {fmtInt(savedLineMetrics.cap)}</b>
                </div>
              </div>
              <div className="compare-table">
                <div className="compare-thead">
                  <span>项目</span><span>原值</span><span>当前值</span>
                </div>
                {compareRows.map(r => (
                  <div className={`compare-trow${r.changed ? ' changed' : ''}`} key={r.label} title={`${r.full}：${r.old} → ${r.now}`}>
                    <span className="compare-tlabel">{r.label}</span>
                    <span className="compare-told">{r.old}</span>
                    <span className="compare-tnow">{r.now}</span>
                  </div>
                ))}
              </div>
              <footer className="compare-panel-ft">
                <span>{totalChanges ? `共 ${totalChanges} 项不同` : '与初始一致'}</span>
                <button className="compare-rebase" onClick={onRebase}>重设对照</button>
              </footer>
            </aside>

            <div className="decision-main compare-main">
          <section className="hero-card">
            <div className="hero-top">
              <span className="hero-eyebrow">推荐方案</span>
              <span className={`risk-chip ${result.riskLevel}`}>
                <Icon name="alert" size={12} /> 风险 · {RISK_LABEL[result.riskLevel]}
              </span>
            </div>
            <h2 className="hero-title">{best.label}</h2>
            <p className="hero-sub">
              第 {fmtDay(best.switchDay)} 天 · {fmtSwitchAt(input.asOfDate, best.switchDay)} 切换 · 拖期 {fmtDay(best.daysLate)} 天
            </p>

            <div className="hero-numbers">
              <div className="hero-metric">
                <span>总成本</span>
                <b>¥{fmtInt(best.cost.total)}</b>
              </div>
              <div className="hero-metric">
                <span>比次优方案省（{savingPct}%）</span>
                <b className="save">¥{fmtInt(result.savingVsNext)}</b>
              </div>
            </div>

            <div className="hero-plans-head">
              <span>方案对比</span>
              <span>推荐已高亮 · 仅供对比</span>
            </div>
            <div className="hero-plans">
              {result.plans.map(p => (
                <div key={p.key} className={`plan-chip${p.key === bestKey ? ' best' : ''}`}>
                  <span className="plan-key">{p.key}</span>
                  <div className="plan-text">
                    <span className="plan-name">{p.label}</span>
                    <span className="plan-cost">
                      ¥{fmtInt(p.cost.total)}
                      {p.key !== 'C' && <em>第 {fmtDay(p.switchDay)} 天</em>}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hero-reason">
              <p>{result.oneLineReason}</p>
              <button className="copy-btn" onClick={copyReason} aria-label="复制一句话理由">
                <Icon name={copied ? 'check' : 'copy'} size={14} /> {copied ? '已复制' : '复制'}
              </button>
            </div>
            <p className={`hero-timing${beforeReady ? ' warn' : ''}`}>
              <Icon name="clock" size={12} />
              起算 {input.asOfDate} 00:00 · 新版可投产 {savedC.newVersionReadyDate}
              {beforeReady && ` · 推荐切换早于可投产日 ${fmtDay(Math.max(0, readyOffset - best.switchDay))} 天，需确认换版准备`}
            </p>
          </section>

          {result.riskSources.length > 0 && (
            <div className="risk-note">
              <Icon name="alert" size={15} />
              <span>主要风险来源：{result.riskSources.join('；')}</span>
            </div>
          )}

          <div className="decision-cards">
            <section className="card block">
              <header className="block-hd">
                <h2>成本对比</h2>
                <span>单位：元</span>
              </header>
              <div className="table-wrap">
                <table className="dtable">
                  <thead>
                    <tr>
                      <th>成本项</th>
                      {result.plans.map(p => <th key={p.key} className={p.key === bestKey ? 'best' : ''}>{p.key} 方案</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {COST_LABELS.map(row => (
                      <tr key={row.key} className={row.key === 'total' ? 'total-row' : ''}>
                        <td className="label">{row.label}</td>
                        {result.plans.map(p => (
                          <td key={p.key} className={row.key === 'total' && p.key === bestKey ? 'best' : ''}>
                            {fmtInt(p.cost[row.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card block">
              <header className="block-hd">
                <h2>成本 – 天数</h2>
                <span>C 方案切换成本 · 单位：元</span>
              </header>
              <CostCurve input={input} />
              <div className="break-even">
                <span className="be-label">盈亏平衡</span>
                <p>{result.breakEven.explanation}</p>
              </div>
            </section>
          </div>

          <div className="decision-cards">
            <section className="card block">
              <header className="block-hd">
                <h2>敏感性</h2>
                <span>参数 ±20%，结论是否翻转</span>
              </header>
              <div className="table-wrap">
                <table className="dtable sensitivity">
                  <thead>
                    <tr><th>参数</th><th>-20% 总成本</th><th>+20% 总成本</th><th>结论翻转</th></tr>
                  </thead>
                  <tbody>
                    {result.sensitivity.map(s => (
                      <tr key={s.param}>
                        <td className="label">{sensitivityLabel(s.param)}</td>
                        <td>{fmtInt(s.lowTotal)}</td>
                        <td>{fmtInt(s.highTotal)}</td>
                        <td>
                          <span className={`flip-badge ${s.recommendationFlips ? 'flip' : 'ok'}`}>
                            {s.recommendationFlips ? '翻转' : '稳定'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card block">
              <header className="block-hd">
                <h2>假设清单</h2>
                <span>{result.assumptions.length} 条</span>
              </header>
              <div className="assumptions">
                {result.assumptions.map((a, i) => <p className="assumption" key={i}>{a}</p>)}
              </div>
              <div className="snapshot">
                快照 {result.snapshotId} · 计算版本 {result.calcVersion} · 全部数字可按参数复算
              </div>
            </section>
          </div>
        </div>
        </div>
        </>
      )}
    </div>
  )
}

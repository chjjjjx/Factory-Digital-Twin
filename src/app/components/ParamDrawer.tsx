import { useEffect, useRef } from 'react'
import type { MachineKind, MachineNode } from '../../core/types'
import { MACHINE_LIBRARY } from '../lib/sampleData'
import { Icon, type IconName } from './Icons'

const KIND_LABEL: Record<MachineKind, string> = {
  lathe: '普通车床', cncLathe: '数控车床', milling: '万能铣床',
  surfaceGrinder: '平面磨床', cylindricalGrinder: '外圆磨床', internalGrinder: '内圆磨床',
  verticalGrinder: '立磨', hobbing: '滚齿机', gearGrinding: '磨齿机', gearInspection: '齿轮检测仪',
  stamping: '冲压', injection: '注塑', assembly: '装配',
  inspection: '检测', packing: '包装', manual: '人工',
}

const KIND_ICON: Record<MachineKind, IconName> = {
  lathe: 'lathe', cncLathe: 'lathe', milling: 'mill',
  surfaceGrinder: 'grind', cylindricalGrinder: 'grind', internalGrinder: 'grind',
  verticalGrinder: 'grind', hobbing: 'gear', gearGrinding: 'gear', gearInspection: 'search',
  stamping: 'press', injection: 'droplet', assembly: 'wrench',
  inspection: 'search', packing: 'boxes', manual: 'user',
}

interface Props {
  open: boolean
  focusId: string | null
  nodes: MachineNode[]
  onClose: () => void
  onAdd: (kind: MachineKind) => void
  onRemove: (id: string) => void
  onMove: (id: string, dir: -1 | 1) => void
  onPatchName: (id: string, name: string) => void
  onPatchModel: (id: string, model: string) => void
  onPatchParam: (id: string, key: 'cycleSec' | 'efficiency' | 'yieldRate' | 'bufferCapacity' | 'uptimeHoursPerDay', value: number) => void
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function ParamDrawer({
  open, focusId, nodes, onClose, onAdd, onRemove, onMove, onPatchName, onPatchModel, onPatchParam,
}: Props) {
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || !focusId) return
    const el = bodyRef.current?.querySelector(`[data-node="${focusId}"]`)
    el?.scrollIntoView({ block: 'center', behavior: 'auto' })
  }, [open, focusId])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="drawer-scrim" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="工位参数" onClick={e => e.stopPropagation()}>
        <header className="drawer-hd">
          <div>
            <h3>工位参数</h3>
            <p>改动即时参与仿真计算；关闭抽屉后可继续运行。</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="drawer-body" ref={bodyRef}>
          <section className="drawer-add">
            <h4>
              <Icon name="plus" size={15} /> 添加工序
            </h4>
            <div className="lib-grid">
              {MACHINE_LIBRARY.map(m => (
                <button key={m.kind} className="lib-btn" onClick={() => onAdd(m.kind)} title={`${m.label} ${m.model}：${m.note}`}>
                  <span className="lib-ico" style={{ color: m.color }}><Icon name={KIND_ICON[m.kind]} size={16} /></span>
                  <span className="lib-text"><b>{m.label}</b><em>{m.model}</em></span>
                </button>
              ))}
            </div>
          </section>

          {nodes.length === 0 && <p className="drawer-empty">产线还没有工位，从上面机器库添加第一道工序。</p>}

          {nodes.map((n, i) => (
            <section key={n.id} data-node={n.id} className={`node-card${focusId === n.id ? ' focused' : ''}`}>
              <div className="node-hd">
                <span className="node-dot" style={{ background: n.appearance.color }} />
                <input
                  className="node-name"
                  defaultValue={n.appearance.name}
                  aria-label="工位名称"
                  onBlur={e => { const v = e.target.value.trim(); if (v && v !== n.appearance.name) onPatchName(n.id, v) }}
                />
                <span className="kind-tag">{KIND_LABEL[n.kind]}</span>
                <input
                  className="node-model-input"
                  defaultValue={n.appearance.model ?? ''}
                  placeholder="设备型号可改"
                  aria-label="设备型号"
                  onBlur={e => {
                    const v = e.target.value.trim()
                    if (v !== (n.appearance.model ?? '')) onPatchModel(n.id, v)
                  }}
                />
                <div className="node-tools">
                  <button className="icon-btn sm" onClick={() => onMove(n.id, -1)} disabled={i === 0} aria-label="上移">
                    <Icon name="up" size={15} />
                  </button>
                  <button className="icon-btn sm" onClick={() => onMove(n.id, 1)} disabled={i === nodes.length - 1} aria-label="下移">
                    <Icon name="down" size={15} />
                  </button>
                  <button className="icon-btn sm danger" onClick={() => onRemove(n.id)} aria-label="删除">
                    <Icon name="close" size={15} />
                  </button>
                </div>
              </div>

              <div className="node-fields">
                <label>
                  <span>节拍 <em>秒/件</em></span>
                  <input type="number" min={0.5} step={0.5} defaultValue={n.params.cycleSec}
                    onBlur={e => onPatchParam(n.id, 'cycleSec', clamp(+e.target.value || n.params.cycleSec, 0.5, 3600))} />
                </label>
                <label>
                  <span>效率 <em>0–1</em></span>
                  <input type="number" min={0.05} max={1} step={0.01} defaultValue={n.params.efficiency}
                    onBlur={e => onPatchParam(n.id, 'efficiency', clamp(+e.target.value || n.params.efficiency, 0.05, 1))} />
                </label>
                <label>
                  <span>良率 <em>0–1</em></span>
                  <input type="number" min={0.05} max={1} step={0.01} defaultValue={n.params.yieldRate}
                    onBlur={e => onPatchParam(n.id, 'yieldRate', clamp(+e.target.value || n.params.yieldRate, 0.05, 1))} />
                </label>
                <label>
                  <span>缓存 <em>件</em></span>
                  <input type="number" min={1} step={10} defaultValue={n.params.bufferCapacity}
                    onBlur={e => onPatchParam(n.id, 'bufferCapacity', clamp(+e.target.value || n.params.bufferCapacity, 1, 100000))} />
                </label>
                <label>
                  <span>日工时 <em>小时</em></span>
                  <input type="number" min={1} max={24} step={1} defaultValue={n.params.uptimeHoursPerDay}
                    onBlur={e => onPatchParam(n.id, 'uptimeHoursPerDay', clamp(+e.target.value || n.params.uptimeHoursPerDay, 1, 24))} />
                </label>
              </div>
            </section>
          ))}

          <p className="drawer-note">
            机器库添加的工位默认 10s 节拍、90% 效率；订单、旧料与切换成本在「变更决策」页调整。
          </p>
        </div>
      </aside>
    </div>
  )
}

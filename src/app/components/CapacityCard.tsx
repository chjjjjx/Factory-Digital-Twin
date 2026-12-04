import type { MachineNode } from '../../core/types'
import { nodeGrossDaily } from '../../core/capacity'
import { fmtCompact } from '../lib/format'

// 产能负荷：工位毛产能对比；整线负荷用订单日均需求 / 合格日产能
export function CapacityCard({
  nodes, demand, bnId, load,
}: { nodes: MachineNode[]; demand: number; bnId: string | null; load: number | null }) {
  const caps = nodes.map(nodeGrossDaily)
  const max = Math.max(demand, ...caps, 1)

  if (nodes.length === 0) {
    return <div className="cap-empty">添加工序后，这里显示各工位日产能与订单需求的对比。</div>
  }

  // 工位多时改用横向条列，名称不挤在柱下
  if (nodes.length > 6) {
    return (
      <div className="cap-rows">
        {nodes.map((n, i) => {
          const hot = n.id === bnId
          return (
            <div className="cap-row" key={n.id}>
              <span className="cap-row-name" title={n.appearance.name}>{n.appearance.name}</span>
              <span className="cap-row-track">
                <i className={hot ? 'hot' : ''} style={{ width: `${Math.max(4, (caps[i] / max) * 100)}%` }} />
                <em style={{ left: `${Math.min(98, (demand / max) * 100)}%` }} />
              </span>
              <span className="cap-row-val">{fmtCompact(caps[i])}</span>
            </div>
          )
        })}
      </div>
    )
  }

  const W = 268
  const H = 108
  const padL = 4
  const padR = 4
  const slot = (W - padL - padR) / Math.max(1, nodes.length)
  const barW = Math.min(26, slot * 0.52)
  const yMax = max * 1.3
  const scale = (v: number) => (v / yMax) * (H - 26)
  const demandY = H - 16 - scale(demand)

  return (
    <svg className="cap-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-label="各工位毛产能与订单日均需求">
      <defs>
        <linearGradient id="capBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b8def" /><stop offset="1" stopColor="#2f63d8" />
        </linearGradient>
        <linearGradient id="capBarHot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" /><stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <line x1={padL} y1={H - 16} x2={W - padR} y2={H - 16} stroke="#e8edf5" strokeWidth="1" />
      {nodes.map((n, i) => {
        const h = Math.max(3, scale(caps[i]))
        const x = padL + slot * i + (slot - barW) / 2
        const hot = n.id === bnId
        return (
          <g key={n.id}>
            <rect x={x} y={H - 16 - h} width={barW} height={h} rx={Math.min(5, barW / 2)} fill={hot ? 'url(#capBarHot)' : 'url(#capBar)'} opacity={hot ? 1 : 0.9} />
            <text x={x + barW / 2} y={H - 22 - h} textAnchor="middle" fontSize="9.5" fill={hot ? '#c2410c' : '#5b6b86'} fontWeight={hot ? 700 : 500}>
              {fmtCompact(caps[i])}
            </text>
            <text x={x + barW / 2} y={H - 4} textAnchor="middle" fontSize="10.5" fill="#7b879c">
              {[...n.appearance.name].slice(0, 4).join('')}
            </text>
          </g>
        )
      })}
      <line x1={padL} y1={demandY} x2={W - padR} y2={demandY} stroke="#e07c0c" strokeWidth="1.2" strokeDasharray="4 4" opacity=".8" />
      <title>{`整线负荷 ${load === null ? '—' : Math.round(load)}% = 订单日均需求 ÷ 合格日产能；柱为工位毛产能`}</title>
    </svg>
  )
}

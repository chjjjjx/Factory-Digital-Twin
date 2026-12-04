import { useMemo } from 'react'
import type { DecisionInput } from '../../core/types'
import { costCAt } from '../../core/cost'
import { lineGrossDaily } from '../../core/capacity'
import { fmtCompact, fmtInt } from '../lib/format'

interface Pt { day: number; total: number }

// 成本-天数曲线：横轴继续生产天数，纵轴总成本，最低点点出
export function CostCurve({ input }: { input: DecisionInput }) {
  const pts = useMemo<Pt[]>(() => {
    const gross = lineGrossDaily(input.pipeline)
    const qty = input.materials.filter(m => m.isLegacy).reduce((a, m) => a + m.quantity, 0)
    const legacyDays = gross > 0 ? qty / gross : 0
    const readyOffset = Math.max(0, (Date.parse(input.change.newVersionReadyDate) - Date.parse(input.asOfDate)) / 86400000 || 0)
    const upper = Math.max(legacyDays, readyOffset, 1) + 2
    const arr: Pt[] = []
    for (let N = 0; N <= upper + 1e-9; N += 0.5) arr.push({ day: N, total: costCAt(input, N).cost.total })
    if (arr.length === 0) arr.push({ day: 0, total: costCAt(input, 0).cost.total })
    return arr
  }, [input])

  const W = 520
  const H = 208
  const left = 48
  const right = 14
  const top = 18
  const bottom = 30
  const minDay = pts[0].day
  const maxDay = pts[pts.length - 1].day
  const totals = pts.map(p => p.total)
  const minT = Math.min(...totals)
  const maxT = Math.max(...totals)
  const spanD = maxDay - minDay || 1
  const spanT = maxT - minT || 1
  const x = (d: number) => left + ((d - minDay) / spanD) * (W - left - right)
  const y = (t: number) => H - bottom - ((t - minT) / spanT) * (H - top - bottom)
  const best = pts.reduce((a, b) => (b.total < a.total ? b : a), pts[0])
  const invalid = !Number.isFinite(best.total) || totals.some(t => !Number.isFinite(t))
  if (invalid) return <p className="curve-empty">产线还没有足够的工序数据，暂时算不出成本曲线。</p>
  const line = pts.map(p => `${x(p.day).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')
  const area = `${left},${H - bottom} ${line} ${W - right},${H - bottom}`
  const gridY = [0, 0.5, 1].map(k => y(minT + spanT * k))
  const bx = x(best.day)
  const by = y(best.total)
  const labelX = Math.min(Math.max(bx - 70, left + 4), W - right - 164)
  const labelY = Math.max(top + 14, by - 34)

  return (
    <svg className="curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`成本-天数曲线，最低点第 ${best.day} 天，总成本 ${Math.round(best.total)} 元`}>
      <defs>
        <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b8def" stopOpacity=".28" />
          <stop offset="1" stopColor="#5b8def" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="curveStroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b9af2" /><stop offset="1" stopColor="#1f4fbf" />
        </linearGradient>
      </defs>

      {gridY.map((gy, i) => (
        <g key={i}>
          <line x1={left} y1={gy} x2={W - right} y2={gy} stroke="#eef2f8" strokeWidth="1" />
          <text x={left - 8} y={gy + 3.5} textAnchor="end" fontSize="9.5" fill="#93a0b5">
            {fmtCompact(minT + spanT * (i / 2))}
          </text>
        </g>
      ))}

      <polygon points={area} fill="url(#curveFill)" />
      <polyline points={line} fill="none" stroke="url(#curveStroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

      {[0, 0.5, 1].map(k => {
        const d = minDay + spanD * k
        return <text key={k} x={x(d)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#93a0b5">{Math.round(d)}天</text>
      })}

      <line x1={bx} y1={by} x2={bx} y2={H - bottom} stroke="#1f4fbf" strokeWidth="1" strokeDasharray="3 4" opacity=".35" />
      <circle cx={bx} cy={by} r="5.5" fill="#ffffff" stroke="#1f4fbf" strokeWidth="2.4" />
      <circle cx={bx} cy={by} r="2.2" fill="#1f4fbf" />

      <g transform={`translate(${labelX}, ${labelY})`}>
        <rect x="0" y="-12" width="160" height="23" rx="7" fill="#ffffff" stroke="#e5ebf4" />
        <text x="10" y="4" fontSize="10.5" fill="#1f3f7a" fontWeight="600">
          C 方案 {best.day.toFixed(1)} 天 · {fmtInt(best.total)} 元
        </text>
      </g>
    </svg>
  )
}

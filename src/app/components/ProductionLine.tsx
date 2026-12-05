import { useId } from 'react'
import type { CSSProperties } from 'react'
import type { MachineKind, MachineNode, MachineStatus, SimSnapshot } from '../../core/types'

// 等距产线场景：纯 SVG 绘制，无外部图片依赖。
// 世界坐标：x 向右，y 向下；工位基点落在传送带顶面（BASE_Y）。

const BASE_Y = 246
const VB_H = 306
const BELT_X0 = 52

// 履带视觉倍率：跟仿真倍速联动，但拉开差距，60x 封顶 40 倍
export function beltVisualRate(speed: number): number {
  if (speed >= 60) return 40
  if (speed >= 10) return 14
  return 1
}

const STATUS_META: Record<MachineStatus, { label: string; color: string }> = {
  running: { label: '运行中', color: '#16a34a' },
  waiting: { label: '等料', color: '#d99a00' },
  blocked: { label: '堵塞', color: '#f97316' },
  fault: { label: '故障', color: '#e5484d' },
  changeover: { label: '换型', color: '#8b5cf6' },
  idle: { label: '空闲', color: '#8a94a6' },
}

type Shell = 'white' | 'navy' | 'orange'
type ItemKind = 'parts' | 'boxes' | 'scan' | 'pack' | 'shelves'

const THEME: Record<MachineKind, { shell: Shell; top: string; side: string; band: string; item: ItemKind }> = {
  lathe: { shell: 'white', top: '#2f63d8', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  cncLathe: { shell: 'white', top: '#2563eb', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  milling: { shell: 'white', top: '#0e9fae', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  surfaceGrinder: { shell: 'white', top: '#64748b', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  cylindricalGrinder: { shell: 'white', top: '#5b6b80', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  internalGrinder: { shell: 'white', top: '#5b6b80', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  verticalGrinder: { shell: 'white', top: '#6b7f96', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  hobbing: { shell: 'white', top: '#b45309', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  gearGrinding: { shell: 'white', top: '#0e7490', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  gearInspection: { shell: 'navy', top: '#1e3d7a', side: '#152c53', band: '#7dd3fc', item: 'scan' },
  stamping: { shell: 'white', top: '#2f63d8', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  injection: { shell: 'white', top: '#0e9fae', side: '#dfe6f1', band: '#f59e0b', item: 'parts' },
  assembly: { shell: 'white', top: '#3b76e8', side: '#dfe6f1', band: '#f59e0b', item: 'boxes' },
  inspection: { shell: 'navy', top: '#2a508f', side: '#152c53', band: '#7dd3fc', item: 'scan' },
  packing: { shell: 'orange', top: '#ffb35c', side: '#c5670d', band: '#ffe2bd', item: 'pack' },
  manual: { shell: 'white', top: '#3b76e8', side: '#dfe6f1', band: '#2456d6', item: 'shelves' },
}

function shellFill(shell: Shell): string {
  if (shell === 'navy') return 'url(#plShellNavy)'
  if (shell === 'orange') return 'url(#plShellOrange)'
  return 'url(#plShellWhite)'
}

function IsoBox({
  x, y, s = 10, top = '#b9d2ff', front = '#6f9ef0', side = '#4a7cd3',
}: { x: number; y: number; s?: number; top?: string; front?: string; side?: string }) {
  const d = s * 0.55
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={`0,0 ${d},${-d * 0.55} ${s + d},${-d * 0.55} ${s},0`} fill={top} />
      <rect x={0} y={0} width={s} height={s * 0.78} fill={front} />
      <polygon points={`${s},0 ${s + d},${-d * 0.55} ${s + d},${s * 0.78 - d * 0.55} ${s},${s * 0.78}`} fill={side} />
    </g>
  )
}

function MachineWindowItems({ kind, theme }: { kind: MachineKind; theme: (typeof THEME)[MachineKind] }) {
  const item = theme.item
  if (item === 'parts') {
    return (
      <g>
        <rect x={-40} y={-68} width={80} height={3} rx={1.5} fill="#ffffff" opacity=".14" />
        <IsoBox x={-32} y={-67} s={16} top="#bcd6ff" front="#5f92ea" side="#4171c6" />
        <IsoBox x={-11} y={-69} s={18} top="#cbe0ff" front="#6f9ef0" side="#4a7cd3" />
        <IsoBox x={12} y={-66} s={14} top="#b0ccff" front="#5687df" side="#3d68b8" />
        <IsoBox x={-22} y={-84} s={12} top="#d6e6ff" front="#7ba7f2" side="#5684d2" />
      </g>
    )
  }
  if (item === 'boxes') {
    return (
      <g>
        <rect x={-40} y={-68} width={80} height={3} rx={1.5} fill="#ffffff" opacity=".14" />
        <IsoBox x={-32} y={-68} s={18} top="#f0d9b0" front="#d8b983" side="#bda06c" />
        <IsoBox x={-9} y={-66} s={17} top="#f5e2c2" front="#e0c493" side="#c3a674" />
        <IsoBox x={13} y={-69} s={19} top="#eed7ae" front="#d4b57f" side="#b99b67" />
        <IsoBox x={-14} y={-88} s={13} top="#f7e9cf" front="#e6cda4" side="#c9ac7b" />
      </g>
    )
  }
  if (item === 'pack') {
    return (
      <g>
        <rect x={-40} y={-68} width={80} height={3} rx={1.5} fill="#ffffff" opacity=".14" />
        <IsoBox x={-28} y={-68} s={19} top="#f6e0bb" front="#e3c491" side="#c8a771" />
        <IsoBox x={-6} y={-66} s={16} top="#f9e8ca" front="#ecd3a8" side="#d3b582" />
        <IsoBox x={15} y={-68} s={18} top="#f2dab3" front="#dcbe88" side="#c0a06a" />
        <IsoBox x={-24} y={-90} s={14} top="#f8e6c8" front="#e5c99b" side="#cbb07c" />
      </g>
    )
  }
  if (item === 'scan') {
    return (
      <g>
        <rect x={-40} y={-68} width={80} height={3} rx={1.5} fill="#7dd3fc" opacity=".4" />
        <IsoBox x={-18} y={-70} s={22} top="#c9ddff" front="#8fb3ef" side="#6f95d4" />
        <rect className="scanline" x={-38} y={-110} width={76} height={2.4} rx={1.2} fill="#67e8f9" opacity=".9" />
        <rect x={-40} y={-96} width={80} height={1.6} rx={0.8} fill="#67e8f9" opacity=".25" />
      </g>
    )
  }
  return (
    <g>
      <rect x={-40} y={-100} width={80} height={3} rx={1.5} fill="#ffffff" opacity=".16" />
      <rect x={-40} y={-70} width={80} height={3} rx={1.5} fill="#ffffff" opacity=".16" />
      <IsoBox x={-32} y={-98} s={15} top="#dbe7f8" front="#b7c9e4" side="#93a8c8" />
      <IsoBox x={-11} y={-96} s={13} top="#e6eefa" front="#c3d2e8" side="#a1b3ce" />
      <IsoBox x={10} y={-99} s={16} top="#dbe7f8" front="#b7c9e4" side="#93a8c8" />
      <IsoBox x={-30} y={-68} s={16} top="#e2ecf9" front="#c0d0e7" side="#9db0cc" />
      <IsoBox x={-6} y={-66} s={14} top="#dbe7f8" front="#b7c9e4" side="#93a8c8" />
    </g>
  )
}

function Machine({
  x, node, status, isBottleneck, loadPct, onSelect, readOnly = false, readOnlyLabel = '基准',
}: {
  x: number
  node: MachineNode
  status: MachineStatus
  isBottleneck: boolean
  loadPct: number | null
  onSelect: (id: string) => void
  readOnly?: boolean
  readOnlyLabel?: string
}) {
  const t = THEME[node.kind]
  const st = STATUS_META[status]
  const name = node.appearance.name
  const labelW = Math.max(72, [...name].length * 14 + 26)
  // 有负荷时，运行中的工位显示预警并改为红色
  const warn = !readOnly && status === 'running' && loadPct !== null && loadPct > 0
  const chipLabel = readOnly ? readOnlyLabel : warn ? '预警' : st.label
  const tone = readOnly ? '#7f8ba1' : warn ? '#e5484d' : st.color
  const chipW = Math.max(68, [...chipLabel].length * 12.5 + 32)
  const light = t.shell === 'white'

  return (
    <g
      className={`station${isBottleneck ? ' is-bn' : ''}${readOnly ? ' is-readonly' : ''}`}
      transform={`translate(${x} ${BASE_Y})`}
      onClick={readOnly ? undefined : () => onSelect(node.id)}
      onKeyDown={readOnly ? undefined : e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(node.id) } }}
      tabIndex={readOnly ? -1 : 0}
      role={readOnly ? undefined : 'button'}
      aria-label={readOnly ? undefined : `${name}，${st.label}，点击编辑参数`}
    >
      <title>{`${name} · ${readOnly ? readOnlyLabel : st.label} · 缓存 ${Math.round(node.params.bufferCapacity)} 件`}</title>

      <ellipse cx={4} cy={5} rx={84} ry={9} fill="#0d172a" opacity=".18" filter="url(#plBlur)" />
      <ellipse cx={0} cy={2} rx={54} ry={5} fill={tone} opacity=".14" />

      <g className="machine">
        {/* 右侧面 */}
        <polygon points="69,-150 95,-166 95,-16 69,0" fill={t.side} />
        <polygon points="74,-145 90,-157 90,-23 74,-13" fill="#ffffff" opacity=".07" />
        <rect x={76} y={-118} width={5} height={34} rx={2.5} fill="rgba(0,0,0,.1)" />

        {/* 顶面 */}
        <polygon points="-69,-150 -43,-166 95,-166 69,-150" fill={t.top} />
        <polygon points="-57,-153 -45,-161 30,-161 18,-153" fill="#ffffff" opacity=".2" />
        <polygon points="72,-152 84,-160 84,-22 72,-14" fill="#ffffff" opacity=".06" />

        {/* 机身正面 */}
        <rect x={-69} y={-150} width={138} height={140} rx={11} fill={shellFill(t.shell)}
          stroke={light ? '#d8e1ee' : 'rgba(255,255,255,.16)'} strokeWidth={1} />
        <rect x={-69} y={-150} width={138} height={2.6} rx={1} fill="#ffffff" opacity=".55" />
        <rect x={-69} y={-150} width={2.4} height={140} rx={1} fill="#ffffff" opacity=".35" />

        {/* 观察窗：外框 + 玻璃 + 内容 */}
        <rect x={-50} y={-132} width={100} height={78} rx={11} fill={light ? '#e4eaf4' : 'rgba(0,0,0,.2)'} />
        <rect x={-46} y={-128} width={92} height={70} rx={8} fill="url(#plWin)" stroke="rgba(255,255,255,.22)" />
        <path d="M-44,-124 L10,-124 L-16,-58 L-44,-58 Z" fill="#ffffff" opacity=".06" />
        <MachineWindowItems kind={node.kind} theme={t} />
        <rect x={-46} y={-62} width={92} height={4} rx={2} fill={t.band} opacity=".9" />

        {/* 控制面板 + 状态灯 */}
        <rect x={18} y={-146} width={36} height={11} rx={3} fill="#0d1a2e" opacity=".9" />
        <circle cx={24} cy={-140.5} r={1.7} fill={tone} />
        <circle cx={30} cy={-140.5} r={1.7} fill="#7d8ba3" opacity=".75" />
        <circle cx={36} cy={-140.5} r={1.7} fill="#7d8ba3" opacity=".75" />

        {/* 面板细节 */}
        <rect x={-48} y={-44} width={96} height={4} rx={2} fill={t.band} opacity={light ? 1 : 0.8} />
        <g stroke={light ? '#c9d4e3' : 'rgba(255,255,255,.32)'} strokeWidth={2} strokeLinecap="round">
          <path d="M24,-30 h20" /><path d="M24,-23 h20" /><path d="M24,-16 h20" />
        </g>
        <circle cx={-54} cy={-22} r={4} fill={tone} />
        <circle cx={-54} cy={-22} r={8} fill={tone} opacity=".18" />

        {/* 底脚 */}
        <rect x={-62} y={-10} width={20} height={10} rx={3} fill={light ? '#cfd9e7' : 'rgba(0,0,0,.28)'} />
        <rect x={42} y={-10} width={20} height={10} rx={3} fill={light ? '#cfd9e7' : 'rgba(0,0,0,.28)'} />
        <rect x={-69} y={-4} width={138} height={4} rx={2} fill="rgba(0,0,0,.08)" />
      </g>

      {/* 名称牌 */}
      <g transform="translate(0 -196)" className="station-name">
        <rect x={-labelW / 2} y={-16} width={labelW} height={32} rx={10} fill="#ffffff" stroke="#e8edf5" />
        <text textAnchor="middle" y={5.5} fontSize={14} fontWeight={600} fill="#1d2c46">{name}</text>
        {isBottleneck && <rect x={labelW / 2 - 11} y={-4.5} width={4} height={9} rx={2} fill="#f59e0b" />}
      </g>

      {/* 状态 */}
      <g transform="translate(0 40)" className="station-status">
        <rect x={-chipW / 2} y={-13.5} width={chipW} height={27} rx={9} fill="#ffffff" stroke="#e8edf5" />
        <circle cx={-chipW / 2 + 15} cy={0} r={4} fill={tone} className={!readOnly && status === 'running' ? 'live-dot' : undefined} />
        <text x={-chipW / 2 + 25} y={4.5} fontSize={12.5} fill="#33415c">{chipLabel}</text>
      </g>

      {isBottleneck && (
        <g transform="translate(0 0)" className="bn-tag">
          <title>{`瓶颈工位：${name}。负荷 = 订单日均需求 ÷ 合格日产能`}</title>
          <rect x={10} y={-240} width={108} height={28} rx={9} fill="#1b3f8f" />
          <text x={64} y={-220.5} textAnchor="middle" fontSize={12} fontWeight={600} fill="#ffffff">
            瓶颈 · 负荷 {loadPct === null ? '—' : Math.round(loadPct)}%
          </text>
          <path d="M 84 -212 L 84 -156 L 69 -156" fill="none" stroke="#1b3f8f" strokeWidth={2} strokeLinejoin="round" />
          <circle cx={69} cy={-156} r={3.6} fill="#f59e0b" stroke="#ffffff" strokeWidth={1.5} />
        </g>
      )}
    </g>
  )
}

function Portal({ x, label, dir }: { x: number; label: string; dir: 'in' | 'out' }) {
  const chipW = 78
  return (
    <g transform={`translate(${x} ${BASE_Y})`} className="portal">
      <ellipse cx={3} cy={9} rx={68} ry={10} fill="#0d172a" opacity=".16" filter="url(#plBlur)" />

      {/* 底座平台 */}
      <polygon points="-60,-4 -36,-18 82,-18 56,-4" fill="#eef2f8" />
      <rect x={-60} y={-4} width={116} height={10} rx={3} fill="#dbe3ee" />
      <rect x={-60} y={-4} width={116} height={2} fill="#ffffff" opacity=".7" />

      {/* 右侧面 + 顶面 */}
      <polygon points="56,-112 78,-124 78,-14 56,-4" fill="#e2e9f2" />
      <polygon points="-56,-112 -34,-124 78,-124 56,-112" fill="#f7f9fc" />
      <polygon points="-46,-115 -36,-121 50,-121 42,-115" fill="#ffffff" opacity=".75" />

      {/* 正面门框 */}
      <rect x={-56} y={-112} width={112} height={108} rx={10} fill="url(#plShellWhite)" stroke="#d8e1ee" />
      <rect x={-56} y={-112} width={112} height={2.4} rx={1} fill="#ffffff" opacity=".6" />

      {/* 通道开口 */}
      <rect x={-34} y={-92} width={68} height={74} rx={8} fill="#0e1a2d" />
      <rect x={-34} y={-92} width={68} height={74} rx={8} fill="url(#plWin)" opacity=".85" />
      <rect x={-34} y={-92} width={68} height={5} rx={2.5} fill="#ffffff" opacity=".1" />
      <rect x={-32} y={-26} width={64} height={8} fill="#2b3648" />
      <path d="M-32,-27 h64" stroke="#94a3b8" strokeWidth={1.4} opacity=".4" />
      <rect x={-46} y={-104} width={20} height={6} rx={2} fill="#2456d6" opacity=".85" />
      <g stroke="#94a3b8" strokeWidth={1.8} strokeLinecap="round" opacity=".45">
        <path d="M-46,-34 h7" /><path d="M-46,-26 h7" /><path d="M39,-34 h7" /><path d="M39,-26 h7" />
      </g>

      <g transform={`translate(${dir === 'in' ? -84 : 84} -54)`} className="portal-arrow">
        <path d="M0,-10 L10,0 L0,10" fill="none" stroke="#f59e0b" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-13,0 H0" stroke="#f59e0b" strokeWidth={3.4} strokeLinecap="round" opacity=".6" />
      </g>

      <g transform="translate(0 40)">
        <rect x={-chipW / 2} y={-13.5} width={chipW} height={27} rx={9} fill="#2b5bd7" />
        <text textAnchor="middle" y={4.5} fontSize={12.5} fontWeight={500} fill="#ffffff">{label}</text>
      </g>
    </g>
  )
}

function Belt({ x1, clipId, rate }: { x1: number; clipId: string; rate: number }) {
  const dur = (base: number) => `${(base / rate).toFixed(3)}s`
  const rollers = []
  for (let x = BELT_X0 + 20; x < x1 - 10; x += 24) {
    rollers.push(<ellipse key={x} cx={x} cy={BASE_Y - 3} rx={7} ry={2.6} fill="#1d2531" opacity=".85" />)
  }
  const treads = []
  for (let x = BELT_X0 - 40; x < x1 + 40; x += 28) {
    const accent = (x - BELT_X0 + 40) % 112 === 0
    treads.push(
      <g key={x}>
        <rect x={x} y={BASE_Y + 3} width={2.4} height={18} rx={1} fill="#ffffff" opacity=".14" />
        <rect x={x + 9} y={BASE_Y + 3} width={1.2} height={18} fill={accent ? '#f59e0b' : '#9ec5ff'} opacity={accent ? '.42' : '.24'} />
        {accent && <rect x={x + 4.2} y={BASE_Y + 7} width={1} height={10} rx={.5} fill="#f59e0b" opacity=".16" />}
      </g>,
    )
  }
  const chevrons = []
  for (let x = BELT_X0 - 56; x < x1 + 56; x += 56) {
    chevrons.push(
      <path
        key={x} d={`M${x},${BASE_Y + 6} l9,6 l-9,6`}
        fill="none" stroke="#f59e0b" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity=".78"
      />,
    )
  }
  const cx = (BELT_X0 + x1) / 2
  return (
    <g className="belt">
      <defs>
        <clipPath id={clipId}>
          <rect x={BELT_X0} y={BASE_Y} width={x1 - BELT_X0} height={24} rx={3} />
        </clipPath>
      </defs>
      <ellipse cx={cx} cy={281} rx={(x1 - BELT_X0) * 0.46} ry={21} fill="#0d172a" opacity=".06" filter="url(#plBlur)" />
      <polygon
        points={`${BELT_X0},${BASE_Y} ${BELT_X0 + 26},${BASE_Y - 16} ${x1 + 26},${BASE_Y - 16} ${x1},${BASE_Y}`}
        fill="url(#plBeltTop)"
      />
      <polygon
        points={`${BELT_X0 + 26},${BASE_Y - 16} ${x1 + 26},${BASE_Y - 16} ${x1 + 26},${BASE_Y - 12} ${BELT_X0 + 26},${BASE_Y - 12}`}
        fill="#8d97a8" opacity=".35"
      />
      <rect x={BELT_X0} y={BASE_Y} width={x1 - BELT_X0} height={24} rx={3} fill="url(#plBeltFront)" />
      <rect x={BELT_X0} y={BASE_Y} width={x1 - BELT_X0} height={2.4} fill="#aab4c4" opacity=".55" />
      <rect x={BELT_X0} y={BASE_Y + 20} width={x1 - BELT_X0} height={3} fill="#ffffff" opacity=".05" />
      <g clipPath={`url(#${clipId})`}>
        <g className="belt-treads" style={{ animationDuration: dur(0.45) }}>{treads}</g>
        <g className="belt-chevrons" style={{ animationDuration: dur(0.9) }}>{chevrons}</g>
        <g className="belt-sheen" style={{ animationDuration: dur(2.6) }}>
          <rect x={BELT_X0 - 220} y={BASE_Y} width={220} height={24} fill="url(#plBeltSheen)" />
        </g>
        <line
          x1={BELT_X0 + 6} y1={BASE_Y + 20.6} x2={x1 - 6} y2={BASE_Y + 20.6}
          stroke="#9ec5ff" strokeWidth={1.4} strokeDasharray="12 20" opacity=".55" className="belt-dash"
          style={{ animationDuration: dur(0.5) }}
        />
      </g>
      <g className="belt-riders" style={{ '--belt-run': `${x1 - BELT_X0 - 40}px` } as CSSProperties}>
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} className="belt-rider" style={{ animationDuration: dur(18), animationDelay: dur(-i * 3) }}>
            {rate >= 8 && [0, 1, 2].map(t => (
              <g key={`trail-${t}`} opacity={0.26 - t * 0.07}>
                <BeltCrate x={BELT_X0 + 16 - 22 * (t + 1)} y={BASE_Y - 7} color="#9ec5ff" />
              </g>
            ))}
            <BeltCrate x={BELT_X0 + 16} y={BASE_Y - 7} color={i % 2 ? '#f4c78a' : '#cfe0ff'} />
          </g>
        ))}
      </g>
      {rollers}
      {[BELT_X0 + 20, x1 - 20].map(x => (
        <g key={x} transform={`translate(${x} ${BASE_Y + 12})`}>
          <g className="belt-roller" style={{ animationDuration: dur(0.95) }}>
            <circle r={9.2} fill="#0d1420" stroke="#8ea4c4" strokeWidth={1.2} />
            <circle r={8.1} fill="none" stroke="#9ec5ff" strokeOpacity=".28" />
            <g stroke="#a8b6ca" strokeWidth="1">
              <line x1={-6.2} x2={6.2} />
              <line y1={-6.2} y2={6.2} />
              <line x1={-4.4} y1={-4.4} x2={4.4} y2={4.4} />
              <line x1={-4.4} y1={4.4} x2={4.4} y2={-4.4} />
            </g>
            <circle r={2.6} fill="#c8d6ea" />
            <circle cx={5.2} cy={-5.2} r={1.5} fill="#f59e0b" />
          </g>
        </g>
      ))}
      <rect x={BELT_X0} y={BASE_Y + 24} width={x1 - BELT_X0} height={7} fill="#0d172a" opacity=".1" filter="url(#plBlur)" />
    </g>
  )
}

function BeltCrate({ x, y, color = '#dfe6f1' }: { x: number; y: number; color?: string }) {
  const s = 10
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={`0,0 5.5,-3 15.5,-3 10,0`} fill="#ffffff" opacity=".75" />
      <rect x={0} y={0} width={s} height={8} fill={color} />
      <polygon points={`10,0 15.5,-3 15.5,5 10,8`} fill="#a9b6c9" />
    </g>
  )
}

interface Props {
  nodes: MachineNode[]
  snap: SimSnapshot
  bnId: string | null
  loadPct: number | null
  running: boolean
  onSelect: (id: string) => void
  readOnly?: boolean
  readOnlyLabel?: string
  speed?: number
}

export function ProductionLine({ nodes, snap, bnId, loadPct, running, onSelect, readOnly = false, readOnlyLabel = '基准', speed = 1 }: Props) {
  const beltClipId = `pl-belt-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const beltRate = beltVisualRate(speed)
  const step = 200
  const start = nodes.length > 5 ? 300 : 700 - ((nodes.length - 1) * step) / 2
  const xs = nodes.map((_, i) => start + i * step)
  const lastX = nodes.length > 5 ? start + (nodes.length - 1) * step : 1100
  const exitX = nodes.length > 5 ? lastX + 200 : 1300
  const vbW = Math.max(1400, exitX + 100)
  const beltX1 = vbW - 52
  const wide = nodes.length > 6
  const stops = [100, ...xs, exitX]

  return (
    <svg
      className={`stage-svg${running ? ' is-running' : ''}${running && speed >= 10 ? ' is-turbo' : ''}${readOnly ? ' is-readonly' : ''}`}
      viewBox={`0 0 ${vbW} ${VB_H}`}
      preserveAspectRatio="xMidYMid meet"
      style={wide ? { minWidth: vbW * 0.92 } : undefined}
      role="img"
      aria-label="产线数字孪生：原料入口经缓存、加工、质检、包装到成品出口"
    >
      <defs>
        <linearGradient id="plShellWhite" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#edf1f7" />
        </linearGradient>
        <linearGradient id="plShellNavy" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#2a4d8c" /><stop offset="1" stopColor="#17325f" />
        </linearGradient>
        <linearGradient id="plShellOrange" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#f9a33c" /><stop offset="1" stopColor="#e07c0c" />
        </linearGradient>
        <linearGradient id="plWin" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#24365a" /><stop offset="0.55" stopColor="#152441" /><stop offset="1" stopColor="#0b1528" />
        </linearGradient>
        <linearGradient id="plBeltTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c8798" /><stop offset="1" stopColor="#4c5564" />
        </linearGradient>
        <linearGradient id="plBeltFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#414b5b" /><stop offset="0.35" stopColor="#2e3644" /><stop offset="1" stopColor="#212836" />
        </linearGradient>
        <linearGradient id="plBeltSheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#bcdcff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="plBlur" x="-40%" y="-80%" width="180%" height="260%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <Belt x1={beltX1} clipId={beltClipId} rate={beltRate} />

      {/* 工位之间的流向箭头 / 物料 / 堵点 */}
      {stops.slice(0, -1).map((x, i) => {
        const next = stops[i + 1]
        const mid = (x + next) / 2
        const node = i < nodes.length ? nodes[i] : null
        const rt = node ? snap.machines.find(m => m.nodeId === node.id) : null
        const ratio = node && rt ? rt.buffer / Math.max(1, node.params.bufferCapacity) : 0
        const jammed = !!node && !!rt && (rt.status === 'blocked' || rt.status === 'fault' || ratio > 0.62)
        if (jammed) {
          // 堵点靠在下游工位入口，而不是两工位中间
          const jamX = next - 94
          return (
            <g key={`gap-${i}`} className="jam">
              <BeltCrate x={jamX} y={BASE_Y - 8} color="#f4a3a3" />
              <BeltCrate x={jamX + 14} y={BASE_Y - 8} color="#ef4444" />
              <BeltCrate x={jamX + 7} y={BASE_Y - 16} color="#f07171" />
              <text x={jamX - 4} y={BASE_Y - 28} fontSize={10.5} fill="#e5484d" fontWeight={600}>堵点</text>
            </g>
          )
        }
        return (
          <g key={`gap-${i}`}>
            <path
              d={`M${mid - 2},${BASE_Y - 30} l9,7 l-9,7`}
              fill="none" stroke="#f59e0b" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
              opacity=".95" className="belt-arrow"
            />
          </g>
        )
      })}

      <Portal x={100} label="原料入口" dir="in" />

      {nodes.map((n, i) => {
        const rt = snap.machines.find(m => m.nodeId === n.id)
        return (
          <Machine
            key={n.id}
            x={xs[i]}
            node={n}
            status={rt?.status ?? 'idle'}
            isBottleneck={bnId === n.id}
            loadPct={loadPct}
            onSelect={onSelect}
            readOnly={readOnly}
            readOnlyLabel={readOnlyLabel}
          />
        )
      })}

      <Portal x={exitX} label="成品出口" dir="out" />
    </svg>
  )
}

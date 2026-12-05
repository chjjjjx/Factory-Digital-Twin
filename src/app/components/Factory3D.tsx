import { Canvas, useFrame } from '@react-three/fiber'
import { Grid, Html, OrbitControls } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { MachineNode, MachineStatus, SimSnapshot } from '../../core/types'
import type { LineMetrics } from '../lib/metrics'

export type FactoryLine = {
  id: number
  label: string
  nodes: MachineNode[]
  snap: SimSnapshot
  bnId: string | null
  loadPct: number | null
  metrics: LineMetrics
  readOnly: boolean
}

const LANE_GAP = 4.8
const STATUS: Record<MachineStatus, { label: string; color: string }> = {
  running: { label: '运行', color: '#43e08a' },
  idle: { label: '空闲', color: '#7f8b99' },
  waiting: { label: '等料', color: '#f5b942' },
  blocked: { label: '堵塞', color: '#ff7a45' },
  fault: { label: '故障', color: '#ff4d4f' },
  changeover: { label: '换型', color: '#b18cff' },
}
const rateOf = (s: number) => (s >= 60 ? 3.2 : s >= 10 ? 1.7 : 0.9)

export function Factory3D({ lines, running, speed, selectedId, onSelect, onAdd }: {
  lines: FactoryLine[]
  running: boolean
  speed: number
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd: () => void
}) {
  const [resetKey, setResetKey] = useState(0)
  const ordered = useMemo(
    () => [...lines.filter(l => !l.readOnly), ...lines.filter(l => l.readOnly).reverse()],
    [lines],
  )
  const current = ordered.find(l => !l.readOnly) ?? ordered[0]
  const centerZ = -((ordered.length - 1) * LANE_GAP) / 2
  const empty = !current || current.nodes.length === 0
  const maxLen = Math.max(10, ...ordered.map(l => Math.max(10, l.nodes.length * 2.6 + 5)))
  const camDist = Math.max(16, maxLen * 0.95 + (ordered.length - 1) * 1.2)
  const camPos = useMemo<[number, number, number]>(() => [camDist * 0.45, camDist * 0.48, camDist], [camDist])

  return (
    <div className="factory3d">
      <div className="f3d-canvas">
        <Canvas
          key={resetKey}
          shadows
          dpr={[1, 1.25]}
          camera={{ position: camPos, fov: 44, near: 0.1, far: 120 }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#eef4fb']} />
          <fog attach="fog" args={['#e9f1fa', 20, 50]} />
          <ambientLight intensity={0.9} color="#e5edf8" />
          <hemisphereLight args={['#ffffff', '#c2d0e0', 0.7]} />
          <directionalLight position={[8, 12, 7]} intensity={1.4} castShadow shadow-mapSize={[1024, 1024]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
            <planeGeometry args={[54, 44]} />
            <meshStandardMaterial color="#e8eef6" roughness={0.95} />
          </mesh>
          <Grid
            position={[0, 0.012, -2]}
            args={[54, 44]}
            cellSize={0.8}
            cellThickness={0.55}
            cellColor="#d5e0ed"
            sectionSize={4}
            sectionThickness={1}
            sectionColor="#c0cfdf"
            fadeDistance={40}
            fadeStrength={1.4}
            infiniteGrid={false}
          />
          {ordered.map((line, i) => (
            <Lane
              key={line.id}
              line={line}
              laneZ={-i * LANE_GAP}
              running={running}
              speed={speed}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.35}
            zoomSpeed={0.45}
            target={[0, 1.2, centerZ]}
            minDistance={6}
            maxDistance={Math.max(30, camDist * 1.6)}
            minPolarAngle={0.35}
            maxPolarAngle={Math.PI / 2.1}
          />
        </Canvas>
        <div className="f3d-vignette" />
      </div>

      <div className="f3d-top">
        <div className="f3d-brand">
          <span className="f3d-logo">NG</span>
          <div>
            <b>齿轮数字工厂 · 仿真台</b>
            <span>NEXUS GEARWORKS / 05 齿轮加工车间</span>
          </div>
        </div>
        <div className="f3d-top-right">
          {running && speed >= 10 && (
            <span className={`f3d-turbo${speed >= 60 ? ' hot' : ''}`}>TURBO · 履带 ×{speed >= 60 ? 40 : 14}</span>
          )}
          <span className="f3d-live"><i className={running ? 'on' : ''} />{running ? '实时仿真' : '待开始'}</span>
          <button className="f3d-reset" onClick={() => setResetKey(k => k + 1)}>重置视角</button>
        </div>
      </div>

      <div className="f3d-bottom">
        <div className="f3d-legend">
          <span><i className="run" />运行</span>
          <span><i className="wait" />等料</span>
          <span><i className="block" />堵塞／堵点</span>
          <span><i className="history" />历史只读</span>
        </div>
        <div className="f3d-metrics">
          <span>合格日产能 <b>{current ? Math.round(current.metrics.cap).toLocaleString() : '—'}</b> 件/天</span>
          <span>负荷 <b>{current?.loadPct != null ? Math.round(current.loadPct) : '—'}%</b></span>
          <span>瓶颈 <b>{current?.metrics.bn?.appearance.name ?? '—'}</b></span>
          <span>仿真时刻 <b>{fmtTime(current?.snap.tSec ?? 0)}</b></span>
        </div>
        <span className="f3d-hint">拖动旋转 · 滚轮缩放</span>
      </div>

      {empty && (
        <div className="f3d-empty">
          <p>产线还没有工位</p>
          <button className="btn-primary sm" onClick={onAdd}>+ 添加工序</button>
        </div>
      )}
    </div>
  )
}

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60)
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

function Lane({ line, laneZ, running, speed, selectedId, onSelect }: {
  line: FactoryLine
  laneZ: number
  running: boolean
  speed: number
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const nodes = line.nodes
  const len = Math.max(10, nodes.length * 2.6 + 5)
  const x0 = -len / 2 + 1
  const x1 = len / 2 - 1
  const stationX = (i: number) => -len / 2 + 2.6 + i * 2.6
  const blockedIdx = line.snap.machines.findIndex((m, i) => {
    const cap = nodes[i]?.params.bufferCapacity ?? 100
    return m.status === 'blocked' || m.status === 'fault' || m.buffer / Math.max(1, cap) > 0.62
  })
  return (
    <group position={[0, 0, laneZ]}>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[len + 1.8, 0.02, 2.5]} />
        <meshStandardMaterial color={line.readOnly ? '#edf2f9' : '#f2f7fd'} roughness={0.95} />
      </mesh>
      {[-1.25, 1.25].map(z => (
        <mesh key={z} position={[0, 0.02, z]}>
          <boxGeometry args={[len + 1.6, 0.012, 0.045]} />
          <meshBasicMaterial color="#d9a52e" />
        </mesh>
      ))}
      <Conveyor x0={x0} x1={x1} />
      <Products x0={x0} x1={x1} blockedX={blockedIdx >= 0 ? stationX(blockedIdx) : null} running={running} speed={speed} />
      <Portal x={x0} label="原料入口" />
      <Portal x={x1} label="成品出口" />
      {nodes.map((n, i) => {
        const rt = line.snap.machines.find(m => m.nodeId === n.id)
        return (
          <Machine
            key={n.id}
            node={n}
            x={stationX(i)}
            status={rt?.status ?? 'idle'}
            buffer={rt?.buffer ?? 0}
            loadPct={line.loadPct}
            bottleneck={line.bnId === n.id}
            selected={selectedId === n.id}
            readOnly={line.readOnly}
            onSelect={onSelect}
          />
        )
      })}
      {blockedIdx >= 0 && <Jam x={stationX(blockedIdx)} />}
      <Html position={[-len / 2 - 0.9, 1.8, 0]} center distanceFactor={12} zIndexRange={[12, 0]}>
        <div className={`f3d-lane${line.readOnly ? ' history' : ''}`}>
          <header><b>{line.label}</b><em>{line.readOnly ? '历史只读' : '当前'}</em></header>
          <span>合格日产能 {Math.round(line.metrics.cap).toLocaleString()} 件/天</span>
          <span>瓶颈 {line.metrics.bn?.appearance.name ?? '—'} · 负荷 {line.loadPct != null ? Math.round(line.loadPct) : '—'}%</span>
        </div>
      </Html>
    </group>
  )
}

function Conveyor({ x0, x1 }: { x0: number; x1: number }) {
  const len = x1 - x0
  const cx = (x0 + x1) / 2
  return (
    <group>
      <mesh position={[cx, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, 0.5, 0.95]} />
        <meshStandardMaterial color="#d6e2ee" metalness={0.2} roughness={0.75} />
      </mesh>
      <mesh position={[cx, 0.6, 0]} castShadow>
        <boxGeometry args={[len, 0.1, 0.82]} />
        <meshStandardMaterial color="#5d6b7a" metalness={0.45} roughness={0.5} />
      </mesh>
      {[-0.44, 0.44].map(z => (
        <mesh key={z} position={[cx, 0.68, z]}>
          <boxGeometry args={[len, 0.08, 0.05]} />
          <meshStandardMaterial color="#c4d2e1" metalness={0.35} roughness={0.5} />
        </mesh>
      ))}
      {[-0.34, 0.34].map(z => (
        <mesh key={`e${z}`} position={[cx, 0.61, z]}>
          <boxGeometry args={[len, 0.015, 0.05]} />
          <meshBasicMaterial color="#e7a33a" />
        </mesh>
      ))}
      {[-len / 2 + 1, 0, len / 2 - 1].map(dx => (
        <mesh key={dx} position={[cx + dx, 0.13, 0]}>
          <boxGeometry args={[0.14, 0.26, 0.7]} />
          <meshStandardMaterial color="#c6d4e2" metalness={0.25} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function Products({ x0, x1, blockedX, running, speed }: {
  x0: number
  x1: number
  blockedX: number | null
  running: boolean
  speed: number
}) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const t = useRef(0)
  const span = x1 - x0
  useFrame((_, dt) => {
    if (running) t.current += dt * rateOf(speed) * 0.12
    refs.current.forEach((m, i) => {
      if (!m) return
      let x = x0 + ((t.current + i / 6) % 1) * span
      if (blockedX != null) x = Math.min(x, blockedX - 1.05)
      m.position.x = x
    })
  })
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={i}
          ref={el => { refs.current[i] = el }}
          position={[x0 + (i / 6) * span, 0.8, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.16, 0.16, 0.12, 14]} />
          <meshStandardMaterial color={i % 2 ? '#e0c08a' : '#cfe0f4'} metalness={0.2} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function Portal({ x, label }: { x: number; label: string }) {
  return (
    <group position={[x, 0, 0]}>
      {[-0.55, 0.55].map(z => (
        <mesh key={z} position={[0, 0.9, z]} castShadow>
          <boxGeometry args={[0.09, 1.8, 0.09]} />
          <meshStandardMaterial color="#39434e" metalness={0.6} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 1.8, 0]}>
        <boxGeometry args={[0.1, 1.25, 0.09]} />
        <meshBasicMaterial color="#f5b942" />
      </mesh>
      <Html position={[0, 2.35, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
        <div className="f3d-portal">{label}</div>
      </Html>
    </group>
  )
}

function Machine({ node, x, status, buffer, loadPct, bottleneck, selected, readOnly, onSelect }: {
  node: MachineNode
  x: number
  status: MachineStatus
  buffer: number
  loadPct: number | null
  bottleneck: boolean
  selected: boolean
  readOnly: boolean
  onSelect: (id: string) => void
}) {
  const st = STATUS[status]
  const warn = status === 'running' && loadPct != null && loadPct > 0
  const color = warn ? '#ff5a52' : st.color
  const accent = node.appearance.color || '#3b82f6'
  return (
    <group position={[x, 0, 0]} onClick={e => { e.stopPropagation(); if (!readOnly) onSelect(node.id) }}>
      <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.05, 0.2, 1.7]} />
        <meshStandardMaterial color="#d6e1ed" metalness={0.2} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <boxGeometry args={[1.65, 1.42, 1.15]} />
        <meshStandardMaterial color="#f3f7fc" metalness={0.12} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.03, 0.585]}>
        <boxGeometry args={[1.14, 0.72, 0.03]} />
        <meshStandardMaterial color="#20364f" metalness={0.35} roughness={0.18} />
      </mesh>
      <mesh position={[0, 1.5, 0.585]}>
        <boxGeometry args={[1.3, 0.1, 0.05]} />
        <meshStandardMaterial color={accent} metalness={0.5} roughness={0.4} emissive={accent} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0.58, 1.76, 0.42]} castShadow>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.6} />
      </mesh>
      <pointLight position={[0.58, 1.76, 0.42]} intensity={1.1} distance={2.4} color={color} />
      {bottleneck && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.22, 40]} />
          <meshBasicMaterial color="#f5b942" transparent opacity={0.7} />
        </mesh>
      )}
      {selected && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.1, 1.24, 40]} />
          <meshBasicMaterial color={accent} transparent opacity={0.85} />
        </mesh>
      )}
      {buffer > 0 && (
        <group position={[-1.15, 0.7, 0]}>
          {Array.from({ length: Math.min(4, Math.ceil(buffer / Math.max(1, node.params.bufferCapacity / 4))) }, (_, i) => (
            <mesh key={i} position={[0, Math.floor(i / 2) * 0.2, (i % 2) * 0.26 - 0.13]} castShadow>
              <boxGeometry args={[0.24, 0.18, 0.24]} />
              <meshStandardMaterial color="#c7d4e3" roughness={0.7} />
            </mesh>
          ))}
        </group>
      )}
      <Html position={[0, 2.45, 0]} center distanceFactor={10.5} zIndexRange={[15, 0]}>
        <div className={`f3d-station${selected ? ' selected' : ''}${readOnly ? ' history' : ''}`}>
          <header><b>{node.appearance.name}</b><i style={{ background: color }} /></header>
          {node.appearance.model && <span className="f3d-st-model">{node.appearance.model}</span>}
          <span style={{ color }}>{warn ? '预警' : st.label} · 缓存 {Math.round(buffer)}/{node.params.bufferCapacity}</span>
          <footer>
            {bottleneck && <em className="bn">瓶颈</em>}
            {warn && <em className="warn">预警</em>}
            <em>{node.params.cycleSec}s</em>
          </footer>
        </div>
      </Html>
    </group>
  )
}

function Jam({ x }: { x: number }) {
  return (
    <group position={[x - 0.9, 0, 0]}>
      {[[0, -0.12], [0.22, 0.05], [0.05, 0.28]].map(([dx, dz], i) => (
        <mesh key={i} position={[dx, 0.8, dz]} castShadow>
          <boxGeometry args={[0.3, 0.26, 0.3]} />
          <meshStandardMaterial color={i === 1 ? '#ef4444' : '#f4a3a3'} emissive="#7a1616" emissiveIntensity={0.4} />
        </mesh>
      ))}
      <Html position={[0.1, 1.35, 0]} center distanceFactor={9} zIndexRange={[12, 0]}>
        <div className="f3d-jam">堵点</div>
      </Html>
    </group>
  )
}

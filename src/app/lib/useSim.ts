// 仿真 hook：用 requestAnimationFrame 推进，倍速只影响每帧推进的物理秒数，不改结果
import { useEffect, useRef, useState } from 'react'
import type { Pipeline, SimSnapshot } from '../../core/types'
import { initSim, step } from '../../core/simulate'

export function useSim(pipeline: Pipeline, feedstock: number) {
  const [snap, setSnap] = useState<SimSnapshot>(() => initSim(pipeline, feedstock))
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(1) // 1x / 10x / 60x
  const rafRef = useRef<number | null>(null)
  const snapRef = useRef(snap)
  snapRef.current = snap
  const structureRef = useRef(pipeline.nodes.map(n => n.id).join('|'))

  // 增删或调整工位顺序后，旧快照的机器数组会和工序错位，直接重开一局
  useEffect(() => {
    const key = pipeline.nodes.map(n => n.id).join('|')
    if (structureRef.current === key) return
    structureRef.current = key
    setRunning(false)
    setSnap(initSim(pipeline, feedstock))
  }, [pipeline, feedstock])

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const tick = (now: number) => {
      const realDt = (now - last) / 1000 // 实际经过秒
      last = now
      // 每帧推进的物理秒 = realDt * speed；步长拆成 1 秒子步保证精度
      let phys = realDt * speed
      let s = snapRef.current
      while (phys > 0) {
        const dt = Math.min(phys, 1)
        s = step(s, pipeline, dt)
        phys -= dt
      }
      setSnap(s)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [running, speed, pipeline])

  const reset = () => {
    setRunning(false)
    setSnap(initSim(pipeline, feedstock))
  }

  return { snap, running, setRunning, speed, setSpeed, reset }
}
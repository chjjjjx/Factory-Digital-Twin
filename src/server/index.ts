// Node 后端：参数快照存档 + 取回（v1 内存存储）
import express from 'express'

const app = express()
app.use(express.json({ limit: '2mb' }))

const snapshots = new Map<string, { input: unknown; result: unknown; ts: number }>()

app.post('/api/snapshot', (req, res) => {
  const { id, input, result } = req.body as { id: string; input: unknown; result: unknown }
  if (!id) return res.status(400).json({ error: 'missing id' })
  snapshots.set(id, { input, result, ts: Date.now() })
  res.json({ ok: true, id })
})

app.get('/api/snapshot/:id', (req, res) => {
  const s = snapshots.get(req.params.id)
  if (!s) return res.status(404).json({ error: 'not found' })
  res.json(s)
})

app.get('/api/health', (_req, res) => res.json({ ok: true }))

const PORT = 5174
app.listen(PORT, () => {
  console.log(`[server] 参数快照服务运行于 http://localhost:${PORT}`)
})
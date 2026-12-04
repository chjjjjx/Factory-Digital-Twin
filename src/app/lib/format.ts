// 展示层格式化：只负责把数字写成人看得懂的样子。
export const fmtInt = (n: number): string => {
  if (!Number.isFinite(n)) return '—'
  return Math.round(n).toLocaleString('zh-CN')
}

export const fmtCompact = (n: number): string => {
  if (!Number.isFinite(n)) return '—'
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`
  return Math.round(n).toString()
}

export const fmtPct = (v: number, digits = 0): string => {
  if (!Number.isFinite(v)) return '—'
  return `${(v * 100).toFixed(digits)}%`
}

export const fmtDateShort = (iso: string): string => {
  if (!iso || iso.length < 10) return iso || '—'
  return `${iso.slice(5, 7)}/${iso.slice(8, 10)}`
}

export const fmtDuration = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h}h ${String(m).padStart(2, '0')}m`
}

// 切换天数：整数不带小数，半天步长保留一位
export const fmtDay = (day: number): string => {
  if (!Number.isFinite(day)) return '—'
  return Number.isInteger(day) ? String(day) : day.toFixed(1)
}

// 决策时点：按基准日 00:00 起算，输出月/日 时:分，避免时区漂移
export const fmtSwitchAt = (asOfDate: string, dayOffset: number): string => {
  const base = Date.parse(`${asOfDate}T00:00:00Z`)
  if (!Number.isFinite(base) || !Number.isFinite(dayOffset)) return '—'
  const d = new Date(base + dayOffset * 86400000)
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mi = String(d.getUTCMinutes()).padStart(2, '0')
  return `${mm}/${dd} ${hh}:${mi}`
}

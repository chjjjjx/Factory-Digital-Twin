import { useEffect, useRef, useState } from 'react'
import type { DecisionInput } from '../../core/types'
import type { computeDecision } from '../../core/cost'
import { bottleneck, dailyCapacity } from '../../core/capacity'
import { Icon } from './Icons'
import { fmtDateShort, fmtDay, fmtInt, fmtSwitchAt } from '../lib/format'
import { sensitivityLabel } from '../lib/metrics'

type ReportResult = ReturnType<typeof computeDecision>
type Provider = 'openai' | 'dsh' | 'qwen'
type AiConfig = { provider: Provider; endpoint: string; model: string; apiKey: string }
type ChatMessage = { role: 'user' | 'assistant'; content: string; error?: boolean }

const STORAGE_KEY = 'report-ai-config'
const PROVIDERS: { id: Provider; label: string; endpoint: string; model: string }[] = [
  { id: 'openai', label: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  { id: 'dsh', label: 'DSH', endpoint: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat' },
  { id: 'qwen', label: '千问', endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-plus' },
]
const DEFAULT_CONFIG: AiConfig = {
  provider: 'dsh',
  endpoint: 'https://api.deepseek.com/chat/completions',
  model: 'deepseek-chat',
  apiKey: '',
}
const RISK_LABEL = { high: '高', medium: '中', low: '低' } as const
const SUGGESTIONS = [
  '用三句话总结这份报告',
  '为什么推荐这个切换时点？',
  '质量风险对结论影响多大？',
  '延期罚款翻倍，结论会变吗？',
]
const AUTO_QUESTION = '请自动分析这份报告：核心结论、最大风险、建议关注的两个动作，控制在 200 字内。'

function inferProvider(endpoint?: string): Provider | null {
  if (!endpoint) return null
  if (endpoint.includes('openai.com')) return 'openai'
  if (endpoint.includes('dashscope')) return 'qwen'
  if (endpoint.includes('deepseek')) return 'dsh'
  return null
}

function loadConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_CONFIG
    const parsed = JSON.parse(raw) as Partial<AiConfig>
    const provider = parsed.provider === 'openai' || parsed.provider === 'dsh' || parsed.provider === 'qwen'
      ? parsed.provider
      : inferProvider(parsed.endpoint) ?? DEFAULT_CONFIG.provider
    return { ...DEFAULT_CONFIG, ...parsed, provider, apiKey: parsed.apiKey ?? '' }
  } catch {
    return DEFAULT_CONFIG
  }
}

function buildSystemPrompt(input: DecisionInput, result: ReportResult): string {
  const cap = dailyCapacity(input.pipeline)
  const bn = bottleneck(input.pipeline)
  const rec = result.plans.find(p => p.key === result.recommended)!
  const legacy = input.materials.filter(m => m.isLegacy).reduce((a, m) => a + m.quantity, 0)
  const plans = result.plans
    .map(p => `${p.key}. ${p.label}：总成本 ${fmtInt(p.cost.total)} 元；切换第 ${fmtDay(p.switchDay)} 天（${fmtSwitchAt(input.asOfDate, p.switchDay)}）；拖期 ${fmtDay(p.daysLate)} 天`)
    .join('\n')
  const costs = result.plans
    .map(p => `${p.key}：旧料报废净损失 ${fmtInt(p.cost.legacyScrapLoss)}，停线损失 ${fmtInt(p.cost.stoppageLoss)}，重启 ${fmtInt(p.cost.restartCost)}，延期罚款 ${fmtInt(p.cost.delayPenalty)}，质量风险 ${fmtInt(p.cost.qualityRiskCost)}`)
    .join('\n')
  const sensitivity = result.sensitivity
    .map(s => `${sensitivityLabel(s.param)}：-20% 总成本 ${fmtInt(s.lowTotal)}，+20% 总成本 ${fmtInt(s.highTotal)}，${s.recommendationFlips ? '结论翻转' : '结论稳定'}`)
    .join('\n')

  return `你是工厂产线变更决策报告的分析助手。只根据下面的报告数据回答；引用具体数字和方案；不要编造数据；用简洁中文、分点，必要时给可执行建议。数字单位为元。
【报告快照】${result.snapshotId}，计算版本 ${result.calcVersion}，基准日 ${input.asOfDate}，新版可投产 ${input.change.newVersionReadyDate}，交期 ${fmtDateShort(input.order.dueDate)}
【推荐】${rec.label}；一句话理由：${result.oneLineReason}；相比次优节省 ${fmtInt(result.savingVsNext)} 元；风险等级：${RISK_LABEL[result.riskLevel]}
【方案】
${plans}
【成本明细】
${costs}
【盈亏平衡】${result.breakEven.explanation}
【敏感性】
${sensitivity}
【风险来源】${result.riskSources.length ? result.riskSources.join('；') : '无'}
【假设】${result.assumptions.join('；')}
【产线】${input.pipeline.name}，${input.pipeline.nodes.length} 道工序，合格日产能 ${fmtInt(cap)} 件/天，瓶颈 ${bn?.appearance.name ?? '—'}
【旧料】${fmtInt(legacy)} 件；【订单】${fmtInt(input.order.quantity)} 件，已完成 ${fmtInt(input.order.completed)} 件`
}

export function ReportAi({ input, result }: { input: DecisionInput; result: ReportResult }) {
  const [config, setConfig] = useState<AiConfig>(loadConfig)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [form, setForm] = useState<AiConfig>(config)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const configured = Boolean(config.endpoint.trim() && config.model.trim() && config.apiKey.trim())

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading])

  const openSettings = () => {
    setForm(config)
    setSettingsOpen(true)
  }

  const saveConfig = () => {
    const next: AiConfig = {
      provider: form.provider,
      endpoint: form.endpoint.trim(),
      model: form.model.trim(),
      apiKey: form.apiKey.trim(),
    }
    if (!next.endpoint || !next.model || !next.apiKey) return
    setConfig(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* 本地存储不可用时仅本次会话生效 */ }
    setSettingsOpen(false)
  }

  const clearConfig = () => {
    setConfig(DEFAULT_CONFIG)
    setForm(DEFAULT_CONFIG)
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* 同上 */ }
    setSettingsOpen(false)
  }

  const ask = async (text: string) => {
    const q = text.trim()
    if (!q || loading) return
    if (!configured) {
      setQuestion(q)
      openSettings()
      return
    }
    const history = messages.filter(m => !m.error).slice(-8)
    setMessages(prev => [...prev, { role: 'user', content: q }])
    setQuestion('')
    setLoading(true)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 60000)
    try {
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0.3,
          max_tokens: 900,
          messages: [
            { role: 'system', content: buildSystemPrompt(input, result) },
            ...history.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: q },
          ],
        }),
        signal: controller.signal,
      })
      const data = await res.json().catch(() => null) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } } | null
      if (!res.ok) throw new Error(data?.error?.message || `接口返回 ${res.status}`)
      const answer = data?.choices?.[0]?.message?.content
      if (!answer) throw new Error('接口没有返回可读内容')
      setMessages(prev => [...prev, { role: 'assistant', content: answer }])
    } catch (err) {
      const reason = err instanceof DOMException && err.name === 'AbortError'
        ? '请求超时（60 秒）'
        : err instanceof Error ? err.message : '未知错误'
      setMessages(prev => [...prev, {
        role: 'assistant',
        error: true,
        content: `请求失败：${reason}。请检查接口地址、Key 与跨域设置。`,
      }])
    } finally {
      clearTimeout(timer)
      setLoading(false)
    }
  }

  return (
    <aside className="ai-panel card" aria-label="AI 报告问答">
      <header className="ai-hd">
        <div className="ai-title">
          <span className="ai-mark">AI</span>
          <div>
            <b>报告问答</b>
            <span>基于当前快照自动分析</span>
          </div>
        </div>
        <div className="ai-hd-actions">
          <span className={`ai-status${configured ? ' on' : ''}`} title={configured ? `已接入 ${PROVIDERS.find(p => p.id === config.provider)?.label ?? ''}` : '未接入'}>
            {configured ? '已接入' : '未接入'}
          </span>
          {messages.length > 0 && (
            <button className="ai-clear" onClick={() => setMessages([])}>清空</button>
          )}
          <button className="ai-config-btn" onClick={() => settingsOpen ? setSettingsOpen(false) : openSettings()}>
            <Icon name="sliders" size={14} /> 接入 API
          </button>
        </div>
      </header>

      {settingsOpen && (
        <div className="ai-config">
          <div className="ai-config-hd">
            <b>接入 API</b>
            <button className="icon-btn sm" onClick={() => setSettingsOpen(false)} aria-label="关闭接入设置">
              <Icon name="close" size={14} />
            </button>
          </div>
          <div className="ai-providers" role="group" aria-label="选择 API 服务商">
            {PROVIDERS.map(p => (
              <button
                key={p.id}
                className={`ai-provider${form.provider === p.id ? ' active' : ''}`}
                onClick={() => setForm(prev => ({ ...prev, provider: p.id, endpoint: p.endpoint, model: p.model }))}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>接口地址（OpenAI 兼容）</span>
            <input value={form.endpoint} onChange={e => setForm(prev => ({ ...prev, endpoint: e.target.value }))} placeholder="https://api.deepseek.com/chat/completions" />
          </label>
          <label className="field">
            <span>模型</span>
            <input value={form.model} onChange={e => setForm(prev => ({ ...prev, model: e.target.value }))} placeholder="deepseek-chat" />
          </label>
          <label className="field">
            <span>API Key</span>
            <input type="password" value={form.apiKey} onChange={e => setForm(prev => ({ ...prev, apiKey: e.target.value }))} placeholder="sk-…" autoComplete="off" />
          </label>
          <p className="ai-config-note">切换服务商会自动填接口和模型，也可手动改。Key 只保存在本机浏览器；提问时会把这份报告摘要发送到该接口，浏览器直连需接口允许跨域。</p>
          <div className="ai-config-actions">
            <button className="btn sm" onClick={clearConfig}>清除</button>
            <button className="btn-primary sm" onClick={saveConfig} disabled={!form.endpoint.trim() || !form.model.trim() || !form.apiKey.trim()}>保存</button>
          </div>
        </div>
      )}

      <div className="ai-body" ref={listRef}>
        {messages.length === 0 && (
          <div className="ai-intro">
            <p>
              基于这份报告提问，我会引用报告里的数字分析。
              {configured ? '' : ' 先点右上「接入 API」填入接口和 Key。'}
            </p>
            <button className="ai-auto" onClick={() => ask(AUTO_QUESTION)} disabled={loading}>
              <Icon name="bulb" size={15} /> 自动分析这份报告
            </button>
            <div className="ai-suggestions">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => ask(s)} disabled={loading}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`ai-msg ${m.role}${m.error ? ' error' : ''}`}>
            {m.role === 'assistant' && <span className="ai-msg-role">AI</span>}
            <div className="ai-bubble">{m.content}</div>
          </div>
        ))}

        {loading && (
          <div className="ai-msg assistant">
            <span className="ai-msg-role">AI</span>
            <div className="ai-bubble ai-typing">正在结合报告分析…</div>
          </div>
        )}
      </div>

      <div className="ai-compose">
        <textarea
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void ask(question)
            }
          }}
          placeholder={configured ? '问这份报告，例如：罚款翻倍会怎样？' : '先接入 API，再提问'}
          rows={2}
          disabled={loading}
        />
        <button className="btn-primary ai-send" onClick={() => void ask(question)} disabled={loading || !question.trim()} aria-label="发送">
          <Icon name="arrow-right" size={16} />
        </button>
      </div>
      <p className="ai-foot">回答由你配置的模型生成，关键数字请复核。</p>
    </aside>
  )
}

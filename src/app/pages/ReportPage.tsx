import { useMemo } from 'react'
import type { DecisionInput } from '../../core/types'
import { computeDecision } from '../../core/cost'
import { dailyCapacity, bottleneck } from '../../core/capacity'
import { CostCurve } from '../components/CostCurve'
import { Icon } from '../components/Icons'
import { ReportAi } from '../components/ReportAi'
import { fmtDateShort, fmtDay, fmtInt, fmtSwitchAt } from '../lib/format'
import { sensitivityLabel } from '../lib/metrics'

const RISK_LABEL = { high: '高', medium: '中', low: '低' } as const

export function ReportPage({ input }: { input: DecisionInput }) {
  const r = useMemo(() => computeDecision(input), [input])
  const cap = dailyCapacity(input.pipeline)
  const bn = bottleneck(input.pipeline)
  const rec = r.plans.find(p => p.key === r.recommended)!

  return (
    <div className="report-page">
      <div className="report-layout">
        <div className="report-main">
          <div className="report-tools">
            <p>打印版按 A4 纵向排版，打印时自动隐藏导航；数据来自当前参数快照。</p>
            <button className="btn-primary" onClick={() => window.print()}>
              <Icon name="printer" size={16} /> 打印 / 另存为 PDF
            </button>
          </div>

          <article className="sheet">
        <header className="sheet-hd">
          <div className="sheet-brand">
            <span className="brand-mark sm"><Icon name="building" size={16} /></span>
            <div>
              <b>工厂数字孪生模拟器</b>
              <span>产线变更决策报告</span>
            </div>
          </div>
          <div className="sheet-meta">
            <span>快照 {r.snapshotId}</span>
            <span>基准日 {fmtDateShort(input.asOfDate)}</span>
            <span>计算版本 {r.calcVersion}</span>
          </div>
        </header>

        <h1>产线变更决策报告</h1>

        <section className="sheet-section">
          <h2><i>01</i> 结论</h2>
          <div className="reason">
            <strong>{r.oneLineReason}</strong>
          </div>
          <p className="sheet-p">
            推荐方案：<b>{rec.label}</b>；第 {fmtDay(rec.switchDay)} 天（{fmtSwitchAt(input.asOfDate, rec.switchDay)}）切换；
            相比次优方案节省 <b>{fmtInt(r.savingVsNext)} 元</b>；
            风险等级：<strong className={`risk-${r.riskLevel}`}>{RISK_LABEL[r.riskLevel]}</strong>。
          </p>
          {r.riskSources.length > 0 && <p className="sheet-p">风险来源：{r.riskSources.join('；')}。</p>}
        </section>

        <section className="sheet-section">
          <h2><i>02</i> 成本对比</h2>
          <table className="dtable">
            <thead>
              <tr><th>成本项（元）</th>{r.plans.map(p => <th key={p.key} className={p.key === r.recommended ? 'best' : ''}>{p.label}</th>)}</tr>
            </thead>
            <tbody>
              <tr><td className="label">旧料报废净损失</td>{r.plans.map(p => <td key={p.key}>{fmtInt(p.cost.legacyScrapLoss)}</td>)}</tr>
              <tr><td className="label">停线损失</td>{r.plans.map(p => <td key={p.key}>{fmtInt(p.cost.stoppageLoss)}</td>)}</tr>
              <tr><td className="label">重启成本</td>{r.plans.map(p => <td key={p.key}>{fmtInt(p.cost.restartCost)}</td>)}</tr>
              <tr><td className="label">延期罚款</td>{r.plans.map(p => <td key={p.key}>{fmtInt(p.cost.delayPenalty)}</td>)}</tr>
              <tr><td className="label">质量风险成本</td>{r.plans.map(p => <td key={p.key}>{fmtInt(p.cost.qualityRiskCost)}</td>)}</tr>
              <tr className="total-row"><td className="label">总成本</td>{r.plans.map(p => <td key={p.key} className={p.key === r.recommended ? 'best' : ''}>{fmtInt(p.cost.total)}</td>)}</tr>
            </tbody>
          </table>
        </section>

        <section className="sheet-section">
          <h2><i>03</i> 盈亏平衡</h2>
          <p className="sheet-p">{r.breakEven.explanation}</p>
        </section>

        <section className="sheet-section">
          <h2><i>04</i> 成本 – 天数曲线</h2>
          <CostCurve input={input} />
        </section>

        <section className="sheet-section">
          <h2><i>05</i> 敏感性</h2>
          <table className="dtable">
            <thead><tr><th>参数</th><th>-20% 总成本</th><th>+20% 总成本</th><th>结论</th></tr></thead>
            <tbody>
              {r.sensitivity.map(s => (
                <tr key={s.param}>
                  <td className="label">{sensitivityLabel(s.param)}</td>
                  <td>{fmtInt(s.lowTotal)}</td>
                  <td>{fmtInt(s.highTotal)}</td>
                  <td><span className={`flip-badge ${s.recommendationFlips ? 'flip' : 'ok'}`}>{s.recommendationFlips ? '翻转' : '稳定'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="sheet-section">
          <h2><i>06</i> 产线概况</h2>
          <p className="sheet-p">
            产线：{input.pipeline.name}（{input.pipeline.nodes.length} 道工序）；合格日产能 {fmtInt(cap)} 件/天；
            瓶颈：{bn?.appearance.name ?? '—'}。
          </p>
          <p className="sheet-p">
            旧料 {fmtInt(input.materials.filter(m => m.isLegacy).reduce((a, m) => a + m.quantity, 0))} 件；
            订单 {fmtInt(input.order.quantity)} 件，已完成 {fmtInt(input.order.completed)} 件，交期 {fmtDateShort(input.order.dueDate)}。
          </p>
          <p className="sheet-p">
            切换时点按基准日 {input.asOfDate} 00:00 起算；新版本可投产日 {input.change.newVersionReadyDate}。
          </p>
        </section>

        <section className="sheet-section">
          <h2><i>07</i> 假设清单</h2>
          <ul className="sheet-list">
            {r.assumptions.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </section>

        <footer className="sheet-footer">
          <span>快照编号：{r.snapshotId}</span>
          <span>计算版本：{r.calcVersion}</span>
          <span>所有数字均可按参数快照复算</span>
        </footer>
      </article>
        </div>

        <ReportAi input={input} result={r} />
      </div>
    </div>
  )
}

import { useId, useState } from 'react'
import { monthStats } from '../utils/monthly.mjs'

export default function MonthlyStats({ tasks }) {
  const [date, setDate] = useState(() => new Date())
  const [day, setDay] = useState(0)
  const gradient = useId()
  const year = date.getFullYear()
  const month = date.getMonth()
  const current = monthStats(tasks, year, month)
  const prevDate = new Date(year, month - 1, 1)
  const previous = monthStats(tasks, prevDate.getFullYear(), prevDate.getMonth())
  const delta = current.total - previous.total
  const max = Math.max(1, ...current.days)
  const width = 650
  const bottom = 145
  const location = (index) => [20 + index * (width - 40) / (current.days.length - 1), bottom - current.days[index] * 118 / max]
  const points = current.days.map((_, index) => location(index).join(',')).join(' ')
  const selected = Math.min(day, current.days.length - 1)
  const [x, y] = location(selected)
  function shift(amount) {
    setDate(new Date(year, month + amount, 1))
    setDay(0)
  }

  return <section className="panel monthly">
    <div className="page-intro"><h2>月度学习统计</h2><div className="row month-switch">
      <button aria-label="上个月" onClick={() => shift(-1)}>‹</button><strong>{year}年{month + 1}月</strong><button aria-label="下个月" onClick={() => shift(1)}>›</button>
    </div></div>
    <div className="metrics">
      {[['新增任务', current.total], ['已完成', current.completed], ['待完成', current.pending], ['完成率', `${current.rate}%`]].map(([label, value]) => <article className="metric" key={label}><p>{label}</p><strong>{value}</strong></article>)}
    </div>
    <p className="muted">上月 {previous.total} 项 · 新增变化 {delta > 0 ? '+' : ''}{delta} 项 · {previous.total ? `环比 ${(delta / previous.total * 100).toFixed(1)}%` : '上月无新增，环比无基数'}</p>
    <div className="chart-grid">
      <div className="metric">
        <h3>每日新增任务</h3>
        {current.total === 0 ? <p className="empty">该月暂无新增任务。</p> : <>
          <div className="chart-tooltip" role="status">{month + 1}月{selected + 1}日 · 新增 {current.days[selected]} 项</div>
          <svg className="learning-chart" viewBox={`0 0 ${width} 165`} role="img" aria-label="每日新增任务趋势" onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect()
            const ratio = ((event.clientX - box.left) / box.width * width - 20) / (width - 40)
            setDay(Math.max(0, Math.min(current.days.length - 1, Math.round(ratio * (current.days.length - 1)))))
          }}>
            <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".24" /><stop offset="100%" stopColor="var(--accent)" stopOpacity=".01" /></linearGradient></defs>
            <path d={`M20 ${bottom}H${width - 20}`} stroke="var(--line)" />
            <polygon points={`20,${bottom} ${points} ${width - 20},${bottom}`} fill={`url(#${gradient})`} />
            <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="3" />
            <line x1={x} x2={x} y1={y} y2={bottom} stroke="var(--accent)" strokeDasharray="4 3" />
            {current.days.map((count, index) => count > 0 && <circle key={index} cx={location(index)[0]} cy={location(index)[1]} r="3" fill="var(--accent)" />)}
            <circle cx={x} cy={y} r="6" fill="var(--accent)" />
          </svg>
          <input aria-label="查看日期" type="range" min="0" max={current.days.length - 1} value={selected} onChange={(event) => setDay(Number(event.target.value))} />
        </>}
      </div>
      <div className="metric distribution">
        <h3>任务完成情况</h3>
        <div className="donut" style={{ '--percent': `${current.rate}%` }} role="img" aria-label={`完成率 ${current.rate}%`}><span>{current.rate}%</span></div>
        <p>已完成 {current.completed} · 待完成 {current.pending}</p>
        <h3>优先级分布</h3>
        {Object.entries({ high: '高', medium: '中', low: '低' }).map(([key, label]) => <label key={key}>{label} · {current.priorities[key]}<progress value={current.priorities[key]} max={current.total || 1} /></label>)}
      </div>
    </div>
  </section>
}

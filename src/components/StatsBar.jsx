function StatsBar({ total, completed, pending, rate }) {
  return (
    <section className="stats" aria-label="学习进度">
      <article className="stat-card">
        <p className="stat-label">任务总数</p >
        <p className="stat-value">{total}</p >
      </article>

      <article className="stat-card">
        <p className="stat-label">已完成</p >
        <p className="stat-value">{completed}</p >
      </article>

      <article className="stat-card">
        <p className="stat-label">待完成</p >
        <p className="stat-value">{pending}</p >
      </article>

      <article className="stat-card stat-card-highlight">
        <p className="stat-label">完成率</p >
        <p className="stat-value">{rate}%</p >
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={rate}
          aria-label="完成率"
        >
          <span style={{ width: `${rate}%` }} />
        </div>
      </article>
    </section>
  )
}

export default StatsBar
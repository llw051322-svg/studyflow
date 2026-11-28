function EmptyState({ hasTasks, query, filter }) {
  if (!hasTasks) {
    return (
      <div className="empty-state">
        <p className="empty-title">还没有学习任务</p>
        <p>从上方表单添加第一项任务，开始规划今天的学习节奏。</p>
      </div>
    )
  }

  const hasQuery = query.trim().length > 0
  const filterLabel =
    filter === 'active' ? '待完成' : filter === 'completed' ? '已完成' : '全部'

  return (
    <div className="empty-state">
      <p className="empty-title">没有匹配的任务</p>
      <p>
        {hasQuery
          ? `没有找到包含「${query.trim()}」的${filterLabel}任务。试试更换关键词或筛选条件。`
          : `当前「${filterLabel}」列表是空的。试试切换筛选，或添加新任务。`}
      </p>
    </div>
  )
}

export default EmptyState

const FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'active', label: '待完成' },
  { id: 'completed', label: '已完成' },
  { id: 'high', label: '高优先级' },
  { id: 'medium', label: '中优先级' },
  { id: 'low', label: '低优先级' },
]
function TaskToolbar({
  filter,
  onFilterChange,
  query,
  onQueryChange,
  sortBy,
  onSortChange,
}) {
  return (
    <section className="toolbar" aria-label="筛选和搜索">
      <div className="filter-group" role="tablist" aria-label="任务状态">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={filter === item.id ? 'filter-btn is-active' : 'filter-btn'}
            onClick={() => onFilterChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className="search-field">搜索任务<input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} /></label>
      <label className="sort-field">
  <span>排序方式</span>
  <select
    value={sortBy}
    onChange={(event) => onSortChange(event.target.value)}
  >
    <option value="dueDate">截止日期：从早到晚</option>
    <option value="priority">优先级：高到低</option>
    <option value="createdAt">创建时间：最新优先</option>
  </select>
</label>
    </section>
  )
}

export default TaskToolbar

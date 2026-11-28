export function monthStats(tasks, year, month) {
  const days = Array(new Date(year, month + 1, 0).getDate()).fill(0)
  const priorities = { high: 0, medium: 0, low: 0 }
  let total = 0
  let completed = 0
  for (const task of tasks) {
    if (!task.createdAt) continue
    const created = new Date(task.createdAt)
    if (created.getFullYear() !== year || created.getMonth() !== month) continue
    days[created.getDate() - 1]++
    total++
    if (task.completed) completed++
    if (Object.hasOwn(priorities, task.priority)) priorities[task.priority]++
  }
  return { days, priorities, total, completed, pending: total - completed, rate: total ? Math.round(completed / total * 100) : 0 }
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidDateString(value) {
  const matched = DATE_PATTERN.exec(value)
  if (!matched) return false

  const year = Number(matched[1])
  const month = Number(matched[2])
  const day = Number(matched[3])
  const date = new Date(year, month - 1, day)

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

export function formatTaskDate(value) {
  if (!isValidDateString(value)) return value

  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  })
}

export function isTaskOverdue(task, today = getLocalDateString()) {
  if (task.completed || !isValidDateString(task.dueDate)) return false
  return task.dueDate < today
}
export function isTaskDueSoon(task, today = getLocalDateString()) {
  if (task.completed || !isValidDateString(task.dueDate)) return false

  const todayDate = new Date(`${today}T00:00:00`)
  const dueDate = new Date(`${task.dueDate}T00:00:00`)

  const diffDays = Math.round(
    (dueDate - todayDate) / (1000 * 60 * 60 * 24)
  )

  return diffDays >= 0 && diffDays <= 3
}
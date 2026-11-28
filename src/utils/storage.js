import { isValidDateString } from './dates'

const STORAGE_KEY = 'studyflow-tasks'

function isValidTask(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.title === 'string' &&
    item.title.trim().length > 0 &&
    isValidDateString(item.dueDate) &&
    ['high', 'medium', 'low'].includes(item.priority) &&
    typeof item.completed === 'boolean'
  )
}

export function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const seenIds = new Set()
    const tasks = []

    for (const item of parsed) {
      if (!isValidTask(item) || seenIds.has(item.id)) continue
      seenIds.add(item.id)
      tasks.push({
        id: item.id,
        title: item.title.trim(),
        dueDate: item.dueDate,
        priority: item.priority,
        completed: item.completed,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : 0,
      })
    }

    return tasks
  } catch {
    return []
  }
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  } catch {
    // 无痕模式或存储空间不足时，避免把整个页面打成白屏
  }
}

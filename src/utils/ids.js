export function createTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function createUniqueTaskId(existingIds) {
  let id = createTaskId()
  while (existingIds.has(id)) {
    id = createTaskId()
  }
  return id
}

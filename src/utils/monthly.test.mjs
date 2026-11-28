import { test } from 'node:test'
import assert from 'node:assert/strict'
import { monthStats } from './monthly.mjs'

test('groups tasks by local creation month across years', () => {
  const tasks = [
    { createdAt: '2025-12-31T23:59:59', dueDate: '2026-01-01', completed: true, priority: 'high' },
    { createdAt: '2026-01-01T00:00:00', dueDate: '2025-12-31', completed: false, priority: 'low' },
    { createdAt: null, completed: true, priority: 'medium' },
  ]
  const december = monthStats(tasks, 2025, 11)
  assert.equal(december.days[30], 1)
  assert.equal(december.rate, 100)
  const january = monthStats(tasks, 2026, 0)
  assert.equal(january.total, 1)
  assert.equal(january.pending, 1)
  assert.equal(january.priorities.low, 1)
})

test('converts offset timestamps and supports leap years and empty months', () => {
  const endOfMonth = new Date(2028, 1, 29, 23, 59).toISOString()
  const firstOfMarch = new Date(2028, 2, 1).toISOString()
  const stats = monthStats([{ createdAt: endOfMonth }, { createdAt: firstOfMarch }], 2028, 1)
  assert.equal(stats.total, 1)
  assert.equal(stats.days.length, 29)
  assert.equal(stats.days[28], 1)
  assert.equal(monthStats([], 2027, 1).days.length, 28)
  assert.equal(monthStats([], 2027, 1).rate, 0)
})

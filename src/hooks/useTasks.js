import { useCallback, useEffect, useState } from 'react'
import { api, createTask, errorMessage, formatTask, getTasks, updateTask } from '../api/tasks'

export function useTasks() {
  const [tasks, setTasks] = useState([])
  const [status, setStatus] = useState({ loading: true, error: '' })

  const reload = useCallback(async () => {
    setStatus({ loading: true, error: '' })
    try {
      setTasks(await getTasks())
      setStatus({ loading: false, error: '' })
    } catch (error) {
      setStatus({ loading: false, error: errorMessage(error) })
    }
  }, [])

  useEffect(() => {
    let active = true
    getTasks().then((data) => {
      if (!active) return
      setTasks(data)
      setStatus({ loading: false, error: '' })
    }, (error) => {
      if (active) setStatus({ loading: false, error: errorMessage(error) })
    })
    return () => { active = false }
  }, [])

  async function addTask(values) {
    const result = await createTask(values)
    setTasks((current) => [result, ...current])
  }

  async function editTask(id, values) {
    const result = await updateTask(id, values)
    setTasks((current) => current.map((item) => item.id === id ? result : item))
  }

  async function batch(ids, action) {
    const { data } = await api.put('/tasks/batch', { ids, action })
    const updates = new Map(data.map((task) => [task.id, formatTask(task)]))
    setTasks((current) => current.map((task) => updates.get(task.id) ?? task))
  }

  return { tasks, status, reload, addTask, editTask, batch }
}

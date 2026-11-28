import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
  timeout: 12000,
})

export function setToken(token) {
  if (token) sessionStorage.setItem('studyflow.token', token)
  else sessionStorage.removeItem('studyflow.token')
}

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('studyflow.token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use((response) => response, (error) => {
  const sent = error.config?.headers?.Authorization
  if (error.response?.status === 401 && sent === `Bearer ${sessionStorage.getItem('studyflow.token')}`) {
    setToken(null)
    window.dispatchEvent(new Event('studyflow:expired'))
  }
  return Promise.reject(error)
})

export function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return `请检查字段 ${detail.map((entry) => entry.loc.at(-1)).join('、')}`
  return error.response ? '操作失败，请重试' : '无法连接服务器，请稍后重试'
}

export const formatTask = (task) => ({ ...task, dueDate: task.due_date, createdAt: task.created_at })

export const getTasks = async () => (await api.get('/tasks')).data.map(formatTask)
export const createTask = async ({ dueDate, ...task }) =>
  formatTask((await api.post('/tasks', { ...task, due_date: dueDate })).data)
export const updateTask = async (id, { dueDate, ...task }) =>
  formatTask((await api.put(`/tasks/${id}`, { ...task, due_date: dueDate })).data)
export const deleteTask = async (id) => api.delete(`/tasks/${id}`)

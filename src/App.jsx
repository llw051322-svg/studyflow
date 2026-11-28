import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage, setToken } from './api/tasks'
import { useTasks } from './hooks/useTasks'
import StudyCalendar from './components/StudyCalendar'
import MonthlyStats from './components/MonthlyStats'
import StatsBar from './components/StatsBar'
import TasksPage from './components/TasksPage'
import { FocusPage, GoalsPage, LearningStats, History, Settings } from './components/Learning'
import './App.css'
import './workspace.css'

const pages = {
  '/': ['⌂', '学习仪表盘'], '/tasks': ['☷', '任务管理'], '/calendar': ['▦', '学习日历'],
  '/focus': ['◷', '番茄钟'], '/goals': ['◎', '学习目标'], '/stats': ['▥', '数据统计'],
  '/history': ['≡', '学习历史'], '/settings': ['⚙', '个人设置'],
}
const readRoute = () => location.hash.slice(1) || '/'

function AuthPage({ register, onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget))
      const result = await api.post(register ? '/auth/register' : '/auth/login', data)
      onLogin(result.data)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-layout">
    <div className="auth-visual"><Brand /><div><h1>让学习<br />更有节奏。</h1><p>管理任务，专注当下，回顾每一次进步。</p></div><span>你的个人学习工作台</span></div>
    <form className="panel auth-form" onSubmit={submit}>
      <h1>{register ? '创建账号' : '登录 StudyFlow'}</h1>
      <label>用户名<input name="username" autoComplete="username" required pattern="[a-zA-Z0-9_.\-]{3,40}" title="3–40 个字母、数字、点、下划线或连字符" /></label>
      <label>密码<input name="password" type="password" required minLength={12} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} /></label>
      {register && <small>至少 12 个字符</small>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? '处理中…' : register ? '注册' : '登录'}</button>
      <a href={register ? '#/login' : '#/register'}>{register ? '已有账号？登录' : '首次使用？注册账号'}</a>
    </form>
  </main>
}

function Brand() {
  return <div className="brand"><span aria-hidden="true">◈</span> StudyFlow</div>
}

function Workspace({ route, profile, setProfile, logout, dark, theme }) {
  const state = useTasks()
  const [learning, setLearning] = useState({ focus: [], habits: [] })
  const [learningError, setLearningError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/learning').then(({ data }) => {
      if (active) setLearning(data)
    }, (error) => {
      if (active) setLearningError(errorMessage(error))
    })
    return () => { active = false }
  }, [])

  const refreshLearning = useCallback(async () => {
    const { data } = await api.get('/learning')
    setLearning(data)
    setLearningError('')
  }, [])

  async function perform(action, message = '已保存') {
    setSaving(true)
    try {
      await action()
      setNotice(message)
      return true
    } catch (error) {
      setNotice(errorMessage(error))
      return false
    } finally {
      setSaving(false)
    }
  }

  const active = state.tasks.filter((task) => !task.deleted && !task.details.archived)
  const completed = active.filter((task) => task.completed).length
  const taskStats = { total: active.length, completed, pending: active.length - completed, rate: active.length ? Math.round(completed / active.length * 100) : 0 }
  const statsTasks = state.tasks.filter((task) => !task.deleted)

  return <div className="workspace">
    <aside className={menu ? 'sidebar open' : 'sidebar'}>
      <Brand />
      <nav aria-label="主导航">{Object.entries(pages).map(([path, [icon, title]]) =>
        <a key={path} href={`#${path}`} aria-current={route === path ? 'page' : undefined} onClick={() => setMenu(false)}><span aria-hidden="true">{icon}</span>{title}</a>
      )}</nav>
      <div className="account"><span>{profile.display_name.slice(0, 1).toUpperCase()}</span><div><strong>{profile.display_name}</strong><small>@{profile.username}</small></div></div>
    </aside>
    <div className="work-area">
      <header className="work-top">
        <button className="menu-toggle" aria-expanded={menu} aria-label="切换导航" onClick={() => setMenu(!menu)}>☰</button>
        <strong>{pages[route]?.[1] ?? '页面未找到'}</strong>
        <div><button onClick={theme}>{dark ? '浅色模式' : '深色模式'}</button> <button onClick={() => perform(logout, '已退出')}>退出</button></div>
      </header>
      <main className="content">
        {state.status.loading && <div className="panel skeleton" role="status">正在加载任务…</div>}
        {state.status.error && <p className="panel error" role="alert">{state.status.error} <button onClick={state.reload}>重试</button></p>}
        {learningError && <p className="panel error" role="alert">{learningError} <button onClick={() => perform(refreshLearning)}>重试</button></p>}
        {route === '/' && <><section className="welcome"><p>{new Date().toLocaleDateString('zh-CN', { dateStyle: 'full' })}</p><h1>{profile.display_name}，欢迎回来</h1><a className="primary" href="#/tasks">查看学习任务 →</a></section><StatsBar {...taskStats} /><MonthlyStats tasks={statsTasks} /></>}
        {route === '/tasks' && <TasksPage state={state} perform={perform} saving={saving} />}
        {route === '/calendar' && <StudyCalendar tasks={active} />}
        <div hidden={route !== '/focus'}><FocusPage tasks={active} owner={profile.id} refresh={refreshLearning} notify={setNotice} /></div>
        {route === '/goals' && <GoalsPage profile={profile} learning={learning} setProfile={setProfile} refresh={refreshLearning} perform={perform} saving={saving} />}
        {route === '/stats' && <><LearningStats learning={learning} /><MonthlyStats tasks={statsTasks} /></>}
        {route === '/history' && <History learning={learning} tasks={state.tasks} />}
        {route === '/settings' && <Settings profile={profile} setProfile={setProfile} perform={perform} saving={saving} refresh={async () => { await Promise.all([state.reload(), refreshLearning()]) }} signOut={() => { setToken(null); setProfile(null) }} />}
        {!Object.hasOwn(pages, route) && <section className="panel"><h1>404 · 页面未找到</h1><a href="#/">返回仪表盘</a></section>}
      </main>
    </div>
    {notice && <div className="toast" role="status">{notice}<button aria-label="关闭提示" onClick={() => setNotice('')}>×</button></div>}
  </div>
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(() => Boolean(sessionStorage.getItem('studyflow.token')))
  const [authError, setAuthError] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('studyflow.theme') === 'dark')

  useEffect(() => {
    function expired() {
      setProfile(null)
      location.hash = '/login'
    }
    function navigate() { setRoute(readRoute()) }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('studyflow:expired', expired)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('studyflow:expired', expired)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('studyflow.theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    if (!sessionStorage.getItem('studyflow.token')) return
    let active = true
    api.get('/profile').then(({ data }) => {
      if (active) setProfile(data)
    }, (error) => {
      if (active && error.response?.status !== 401) setAuthError(errorMessage(error))
    }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  function login({ token, profile: account }) {
    setToken(token)
    setProfile(account)
    if (route === '/login' || route === '/register' || !Object.hasOwn(pages, route)) location.hash = '/'
  }

  async function logout() {
    await api.post('/auth/logout')
    setToken(null)
    setProfile(null)
    location.hash = '/login'
  }

  if (checking) return <main className="panel skeleton" role="status">正在恢复会话…</main>
  if (authError && !profile) return <main className="panel"><p role="alert">{authError}</p><button onClick={() => location.reload()}>重试连接</button></main>
  if (!profile) return <AuthPage key={route === '/register' ? 'register' : 'login'} register={route === '/register'} onLogin={login} />
  return <Workspace key={profile.id} route={['/login', '/register'].includes(route) ? '/' : route} profile={profile} setProfile={setProfile} logout={logout} dark={dark} theme={() => setDark(!dark)} />
}

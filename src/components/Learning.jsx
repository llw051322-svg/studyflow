import { useEffect, useState } from 'react'
import { api, errorMessage } from '../api/tasks'
import { getLocalDateString } from '../utils/dates'

const modes = { focus: '专注', short: '短休息', long: '长休息' }
const defaults = { focus: 25, short: 5, long: 15 }
const minuteLabel = (seconds) => `${(seconds / 60).toLocaleString('zh-CN', { maximumFractionDigits: 1 })} 分钟`
const dayAt = (offset, now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
const total = (records) => records.reduce((sum, item) => sum + item.seconds, 0)

function readTimer(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? null
  } catch {
    return null
  }
}

export function FocusPage({ tasks, owner, refresh, notify }) {
  const storageKey = `studyflow.timer.v1.${owner}`
  const [run, setRun] = useState(() => readTimer(storageKey))
  const [mode, setMode] = useState('focus')
  const [minutes, setMinutes] = useState(defaults.focus)
  const [taskId, setTaskId] = useState('')
  const [now, setNow] = useState(Date.now)
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const left = run ? Math.max(0, run.ends ? run.ends - now : run.remaining) : (Number(minutes) || 0) * 60000
  const expired = Boolean(run?.ends && left === 0)
  const seconds = Math.ceil(left / 1000)

  useEffect(() => {
    if (run) localStorage.setItem(storageKey, JSON.stringify(run))
    else localStorage.removeItem(storageKey)
  }, [run, storageKey])

  useEffect(() => {
    if (!run?.ends) return
    const tick = () => setNow(Date.now())
    const interval = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [run?.ends])

  useEffect(() => {
    if (!expired) return
    let active = true
    async function finish() {
      try {
        if (run.mode === 'focus') {
          await api.post('/learning/focus', {
            run_id: run.id, task_id: run.taskId ? Number(run.taskId) : null,
            seconds: run.duration, ended_at: new Date(run.ends).toISOString(),
          })
          await refresh()
        }
        if (active) {
          const announcement = run.mode === 'focus' ? '专注结束，记录已保存。' : '休息结束。'
          setMessage(announcement)
          notify(announcement)
          setRun(null)
        }
      } catch (error) {
        if (active) {
          setMessage(errorMessage(error))
          notify(errorMessage(error))
        }
      }
    }
    finish()
    return () => { active = false }
  }, [expired, run, retry, refresh, notify])

  function start(event) {
    event.preventDefault()
    const startTime = Date.now()
    setNow(startTime)
    setMessage('')
    setRun({ id: crypto.randomUUID(), mode, taskId, ends: startTime + minutes * 60000, duration: Number(minutes) * 60 })
  }

  return <section className="panel timer">
    <h1>番茄钟</h1>
    <div className="row centered">{Object.entries(modes).map(([key, label]) =>
      <button type="button" key={key} disabled={Boolean(run)} aria-pressed={(run?.mode ?? mode) === key} onClick={() => { setMode(key); setMinutes(defaults[key]) }}>{label}</button>
    )}</div>
    <output className="clock" aria-label="剩余时间">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</output>
    {run ? <div className="row centered">
      {expired ? <button onClick={() => setRetry(retry + 1)}>重试保存</button> : <><button className="primary" onClick={() => {
        const current = Date.now()
        setNow(current)
        if (run.ends && run.ends <= current) return
        setRun(run.ends ? { ...run, remaining: run.ends - current, ends: null } : { ...run, ends: current + run.remaining })
      }}>{run.ends ? '暂停' : '继续'}</button><button onClick={() => { setRun(null); setMessage('计时已重置。') }}>重置</button></>}
    </div> : <form onSubmit={start} className="row centered">
      <label>时长（分钟）<input type="number" min={1} max={180} step={1} required value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
      {mode === 'focus' && <label>关联任务<select value={taskId} onChange={(event) => setTaskId(event.target.value)}><option value="">无关联任务</option>{tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>}
      <button className="primary">开始</button>
    </form>}
    <p role="status">{message || (expired ? '正在保存专注记录…' : '')}</p>
  </section>
}

function dailyTotals(focus) {
  const days = new Map()
  for (const item of focus) {
    const day = getLocalDateString(new Date(item.ended_at))
    days.set(day, (days.get(day) ?? 0) + item.seconds)
  }
  return days
}

function currentPeriods(focus, now = new Date()) {
  const today = getLocalDateString(now)
  const monday = getLocalDateString(dayAt(-((now.getDay() + 6) % 7), now))
  const days = dailyTotals(focus)
  let streak = 0
  let offset = days.has(today) ? 0 : -1
  while (days.has(getLocalDateString(dayAt(offset, now)))) {
    streak++
    offset--
  }
  return {
    today: days.get(today) ?? 0,
    week: [...days].filter(([day]) => day >= monday && day <= today).reduce((sum, [, value]) => sum + value, 0),
    month: total(focus.filter((item) => getLocalDateString(new Date(item.ended_at)).slice(0, 7) === today.slice(0, 7))),
    year: total(focus.filter((item) => new Date(item.ended_at).getFullYear() === now.getFullYear())),
    streak, days,
  }
}

export function GoalsPage({ profile, learning, setProfile, refresh, perform, saving }) {
  const periods = currentPeriods(learning.focus)
  const today = getLocalDateString()
  const entry = learning.habits.find((habit) => habit.day === today)
  return <>
    <div className="page-intro"><h1>学习目标</h1><p>连续学习 {periods.streak} 天</p></div>
    <section className="panel goal-list">
      {[['每日目标', periods.today, profile.daily_minutes], ['每周目标', periods.week, profile.weekly_minutes]].map(([label, elapsed, goal]) =>
        <div key={label}><h2>{label}</h2><p>{minuteLabel(elapsed)} / {goal} 分钟</p><progress aria-label={label} max={goal * 60} value={Math.min(elapsed, goal * 60)} /></div>
      )}
    </section>
    <form className="panel editor" onSubmit={(event) => {
      event.preventDefault()
      const values = new FormData(event.currentTarget)
      perform(async () => setProfile((await api.put('/profile', { display_name: profile.display_name, daily_minutes: Number(values.get('daily')), weekly_minutes: Number(values.get('weekly')) })).data))
    }}>
      <h2>调整目标</h2>
      <div className="form-pair"><label>每日分钟数<input type="number" name="daily" defaultValue={profile.daily_minutes} min={1} max={1440} required /></label><label>每周分钟数<input type="number" name="weekly" defaultValue={profile.weekly_minutes} min={1} max={10080} required /></label></div>
      <button className="primary" disabled={saving}>保存目标</button>
    </form>
    <form className="panel editor" key={entry?.note ?? today} onSubmit={(event) => {
      event.preventDefault()
      const note = new FormData(event.currentTarget).get('note')
      perform(async () => { await api.put('/learning/habit', { day: today, note }); await refresh() })
    }}>
      <h2>今日学习打卡</h2><label>学习笔记<textarea name="note" maxLength={300} defaultValue={entry?.note} /></label><button className="primary" disabled={saving}>{entry ? '更新打卡' : '记录打卡'}</button>
    </form>
  </>
}

export function LearningStats({ learning }) {
  const now = new Date()
  const periods = currentPeriods(learning.focus, now)
  const categories = new Map()
  for (const item of learning.focus) {
    const category = item.category || '未分类'
    categories.set(category, (categories.get(category) ?? 0) + item.seconds)
  }
  const cells = Array.from({ length: 84 }, (_, index) => {
    const day = getLocalDateString(dayAt(index - 83, now))
    return { day, seconds: periods.days.get(day) ?? 0 }
  })
  const recent = cells.slice(-14)
  const max = Math.max(60, ...recent.map((day) => day.seconds))
  const points = recent.map((day, index) => `${20 + index * 42},${127 - day.seconds / max * 102}`).join(' ')

  return <>
    <div className="page-intro"><h1>学习数据分析</h1></div>
    <div className="metrics">{Object.entries({ '今日专注': periods.today, '本周专注': periods.week, '本月专注': periods.month, '今年专注': periods.year }).map(([label, value]) => <article className="panel" key={label}><p>{label}</p><strong>{minuteLabel(value)}</strong></article>)}</div>
    <section className="panel"><h2>学习热力图</h2><div className="heatmap">{cells.map(({ day, seconds }) => <span key={day} className={`heat-${Math.min(4, Math.ceil(seconds / 1800))}`} title={`${day} · ${minuteLabel(seconds)}`} aria-label={`${day} · ${minuteLabel(seconds)}`} />)}</div></section>
    <section className="panel"><h2>近 14 天专注趋势</h2>{learning.focus.length === 0 ? <p className="empty">完成第一次专注后开始记录趋势。</p> : <svg className="learning-chart" viewBox="0 0 590 150" role="img" aria-label="近 14 天专注时长折线图"><path d="M20 127H566" stroke="currentColor" opacity=".3" /><polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="3" />{recent.map((day, index) => <circle key={day.day} r="5" cx={20 + index * 42} cy={127 - day.seconds / max * 102} fill="var(--accent)"><title>{day.day} · {minuteLabel(day.seconds)}</title></circle>)}</svg>}</section>
    <section className="panel"><h2>分类与专注效率</h2><p>完成 {learning.focus.length} 次专注 · 平均单次 {minuteLabel(learning.focus.length ? total(learning.focus) / learning.focus.length : 0)}</p>
      {[...categories].map(([category, value]) => <label key={category}>{category} · {minuteLabel(value)}<progress value={value} max={total(learning.focus)} /></label>)}
    </section>
  </>
}

export function History({ learning, tasks }) {
  const names = new Map(tasks.map((task) => [task.id, task.title]))
  const focus = [...learning.focus].sort((a, b) => b.ended_at.localeCompare(a.ended_at))
  return <>
    <div className="page-intro"><h1>学习历史</h1></div>
    <section className="panel"><h2>专注记录</h2>{focus.length === 0 && <p className="empty">暂无专注记录。</p>}<ul className="history">{focus.map((item) => <li key={item.run_id}><strong>{names.get(item.task_id) || item.category || '专注学习'}</strong><span>{new Date(item.ended_at).toLocaleString('zh-CN')}</span><span>{minuteLabel(item.seconds)}</span></li>)}</ul></section>
    <section className="panel"><h2>习惯打卡</h2>{learning.habits.length === 0 && <p className="empty">暂无习惯打卡。</p>}<ul className="history">{[...learning.habits].reverse().map((item) => <li key={item.day}><strong>{item.day}</strong><span>{item.note || '已打卡'}</span></li>)}</ul></section>
  </>
}

function download(name, content, mediaType) {
  const url = URL.createObjectURL(new Blob([content], { type: mediaType }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function csvCell(value) {
  const text = String(value ?? '')
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function Settings({ profile, setProfile, perform, saving, refresh, signOut }) {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState('')
  async function exportData(csv) {
    await perform(async () => {
      const { data } = await api.get('/backup')
      const day = getLocalDateString()
      if (!csv) {
        download(`studyflow-${day}.json`, JSON.stringify(data, null, 2), 'application/json')
        return
      }
      const rows = [['标题', '分类', '描述', '截止日期', '优先级', '已完成', '创建时间']]
      for (const task of data.tasks) rows.push([task.title, task.details.category, task.description, task.due_date, task.priority, task.completed, task.created_at])
      download(`studyflow-tasks-${day}.csv`, '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8')
    }, '已生成导出文件')
  }
  return <>
    <div className="page-intro"><h1>个人设置</h1></div>
    <form className="panel editor" onSubmit={(event) => {
      event.preventDefault()
      const display_name = new FormData(event.currentTarget).get('display_name').trim()
      perform(async () => setProfile((await api.put('/profile', { display_name, daily_minutes: profile.daily_minutes, weekly_minutes: profile.weekly_minutes })).data))
    }}>
      <h2>个人资料</h2><p>账号 @{profile.username}</p><label>显示名称<input name="display_name" defaultValue={profile.display_name} required maxLength={60} pattern=".*\S.*" /></label><button className="primary" disabled={saving}>保存资料</button>
    </form>
    <form className="panel editor" onSubmit={(event) => {
      event.preventDefault()
      const values = Object.fromEntries(new FormData(event.currentTarget))
      perform(async () => { await api.put('/profile/password', values); signOut() })
    }}>
      <h2>修改密码</h2><div className="form-pair"><label>当前密码<input name="current_password" type="password" minLength={12} maxLength={128} autoComplete="current-password" required /></label><label>新密码<input name="new_password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required /></label></div>
      <button className="primary" disabled={saving}>修改密码并退出</button>
    </form>
    <section className="panel editor"><h2>数据备份与恢复</h2><div className="row"><button disabled={saving} onClick={() => exportData(false)}>导出 JSON 备份</button><button disabled={saving} onClick={() => exportData(true)}>导出任务 CSV</button></div>
      <label>选择 JSON 备份<input type="file" accept=".json,application/json" onChange={(event) => { setFile(event.target.files[0] ?? null); setResult('') }} /></label>
      <button disabled={saving || !file} onClick={async () => {
        if (file.size > 10 * 1024 * 1024) { setResult('文件超过 10 MB。'); return }
        let data
        try { data = JSON.parse(await file.text()) } catch { setResult('JSON 文件格式无效。'); return }
        await perform(async () => {
          const { data: report } = await api.post('/backup', data)
          setResult(report.duplicate ? '该备份已导入。' : `恢复完成，新增 ${report.imported} 项任务。`)
          await refresh()
        }, '导入请求已处理')
      }}>导入并合并备份</button>
      <p role="status">{result}</p>
    </section>
  </>
}

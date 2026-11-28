import { useState } from 'react'
import { getLocalDateString, isTaskDueSoon, isTaskOverdue } from '../utils/dates'

const priorities = { high: '高', medium: '中', low: '低' }
const priorityOrder = ['high', 'medium', 'low']

function TaskEditor({ task, save, close, saving }) {
  const [subtasks, setSubtasks] = useState(task?.details.subtasks ?? [])
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const { title, dueDate, priority, description, category, tags } = Object.fromEntries(fields)
    const values = {
      title: title.trim(), dueDate, priority, description,
      details: { category: category.trim(), tags: [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))], subtasks },
    }
    await save(values)
  }
  return <form className="panel editor" onSubmit={submit}>
    <h2>{task ? '编辑学习任务' : '新建学习任务'}</h2>
    <label>任务名称<input name="title" defaultValue={task?.title} required maxLength={80} pattern=".*\S.*" /></label>
    <div className="form-pair">
      <label>截止日期<input name="dueDate" type="date" defaultValue={task?.dueDate} /></label>
      <label>优先级<select name="priority" defaultValue={task?.priority ?? 'medium'}>{priorityOrder.map((key) => <option key={key} value={key}>{priorities[key]}</option>)}</select></label>
      <label>分类<input name="category" defaultValue={task?.details.category} maxLength={60} /></label>
      <label>标签（逗号分隔）<input name="tags" defaultValue={task?.details.tags.join(', ')} maxLength={300} /></label>
    </div>
    <label>详细描述<textarea name="description" defaultValue={task?.description} maxLength={1000} /></label>
    <fieldset><legend>子任务</legend>
      {subtasks.map((item, index) => <div className="row" key={index}>
        <input aria-label={`子任务 ${index + 1}`} required maxLength={80} pattern=".*\S.*" value={item.title} onChange={(event) => setSubtasks(subtasks.map((row, position) => position === index ? { ...row, title: event.target.value } : row))} />
        <button type="button" aria-label={`移除子任务 ${index + 1}`} onClick={() => setSubtasks(subtasks.filter((_, position) => position !== index))}>移除</button>
      </div>)}
      <button type="button" disabled={subtasks.length >= 30} onClick={() => setSubtasks([...subtasks, { title: '', completed: false }])}>添加子任务</button>
    </fieldset>
    <div className="row"><button className="primary" disabled={saving}>保存任务</button><button type="button" onClick={close}>取消</button></div>
  </form>
}

export default function TasksPage({ state, perform, saving }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [priority, setPriority] = useState('')
  const [sort, setSort] = useState('due')
  const [edit, setEdit] = useState(null)
  const [selected, setSelected] = useState([])
  const [confirm, setConfirm] = useState([])
  const [undo, setUndo] = useState([])
  const today = getLocalDateString()
  const matches = {
    all: () => true, today: (task) => task.dueDate === today, soon: isTaskDueSoon,
    overdue: isTaskOverdue, completed: (task) => task.completed, active: (task) => !task.completed,
    archive: () => true, trash: () => true,
  }
  const visible = state.tasks.filter((task) => {
    if (task.deleted !== (status === 'trash')) return false
    if (!task.deleted && task.details.archived !== (status === 'archive')) return false
    return (!priority || task.priority === priority) && matches[status](task)
      && [task.title, task.description, task.details.category, ...task.details.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  }).sort((a, b) => sort === 'priority' ? priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority)
    : sort === 'created' ? (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      : (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
  const ids = visible.filter((task) => selected.includes(task.id)).map((task) => task.id)
  async function batch(targets, action) {
    if (await perform(() => state.batch(targets, action))) {
      setSelected([])
      setConfirm([])
      if (action === 'delete') setUndo(targets)
      if (action === 'restore') setUndo([])
    }
  }

  return <>
    <div className="page-intro"><h1>任务管理</h1><button className="primary" onClick={() => setEdit({ id: 'new' })}>＋ 新建任务</button></div>
    {edit && <TaskEditor key={edit.id} task={edit.id === 'new' ? null : edit} close={() => setEdit(null)} saving={saving} save={async (values) => {
      if (await perform(() => edit.id === 'new' ? state.addTask(values) : state.editTask(edit.id, values))) setEdit(null)
    }} />}
    <section className="panel">
      <div className="filters">
        <input type="search" aria-label="搜索任务" placeholder="搜索任务、分类或标签" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="任务状态" value={status} onChange={(e) => { setStatus(e.target.value); setSelected([]) }}>
          {Object.entries({ all: '全部任务', active: '待完成', completed: '已完成', today: '今日', soon: '即将到期', overdue: '已逾期', archive: '归档', trash: '回收站' }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="优先级" value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">全部优先级</option>{priorityOrder.map((key) => <option key={key} value={key}>{priorities[key]}</option>)}</select>
        <select aria-label="排序" value={sort} onChange={(e) => setSort(e.target.value)}><option value="due">按截止日期</option><option value="priority">按优先级</option><option value="created">按创建时间</option></select>
      </div>
      {undo.length > 0 && <p>任务已移入回收站 <button disabled={saving} onClick={() => batch(undo, 'restore')}>撤销删除</button></p>}
      {ids.length > 0 && <div className="row">
        <span>已选择 {ids.length} 项</span>
        {status === 'trash' ? <button disabled={saving} onClick={() => batch(ids, 'restore')}>恢复</button> : <>
          <button disabled={saving} onClick={() => batch(ids, 'complete')}>标记完成</button>
          <button disabled={saving} onClick={() => batch(ids, status === 'archive' ? 'unarchive' : 'archive')}>{status === 'archive' ? '取消归档' : '归档'}</button>
          <button disabled={saving} onClick={() => setConfirm(ids)}>删除</button>
        </>}
      </div>}
      {visible.length === 0 && !state.status.loading && <p className="empty">当前没有符合条件的任务。</p>}
      <ul className="task-rows">{visible.map((task) => <li key={task.id}>
        <input type="checkbox" aria-label={`选择 ${task.title}`} checked={selected.includes(task.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, task.id] : selected.filter((id) => id !== task.id))} />
        <div className="task-copy">
          <strong className={task.completed ? 'done' : ''}>{task.title}</strong>
          <div className="meta"><span>{priorities[task.priority]}优先级</span>{task.dueDate && <span className={isTaskOverdue(task) ? 'error' : ''}>{isTaskOverdue(task) ? '逾期 ' : isTaskDueSoon(task) ? '即将到期 ' : ''}{task.dueDate}</span>}{task.details.category && <span>{task.details.category}</span>}{task.details.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
          {task.description && <p>{task.description}</p>}
          {task.details.subtasks.length > 0 && <details><summary>子任务 {task.details.subtasks.filter((item) => item.completed).length}/{task.details.subtasks.length}</summary>
            {task.details.subtasks.map((item, index) => <label className="check" key={index}><input type="checkbox" checked={item.completed} disabled={saving || task.deleted} onChange={(event) => {
              const completed = event.target.checked
              perform(() => state.editTask(task.id, { details: { subtasks: task.details.subtasks.map((row, position) => position === index ? { ...row, completed } : row) } }))
            }} />{item.title}</label>)}
          </details>}
        </div>
        {!task.deleted && <div className="row">
          <button disabled={saving} onClick={() => perform(() => state.editTask(task.id, { completed: !task.completed }))}>{task.completed ? '重新开启' : '完成'}</button>
          <button onClick={() => setEdit(task)}>编辑</button><button onClick={() => setConfirm([task.id])}>删除</button>
        </div>}
      </li>)}</ul>
    </section>
    {confirm.length > 0 && <dialog ref={(element) => { if (element && !element.open) element.showModal() }} onCancel={(event) => { event.preventDefault(); setConfirm([]) }} aria-labelledby="delete-title" className="confirm"><h2 id="delete-title">删除 {confirm.length} 项任务？</h2><p>任务将移入回收站，可以恢复。</p><div className="row"><button autoFocus onClick={() => setConfirm([])}>取消</button><button className="danger" disabled={saving} onClick={() => batch(confirm, 'delete')}>确认删除</button></div></dialog>}
  </>
}

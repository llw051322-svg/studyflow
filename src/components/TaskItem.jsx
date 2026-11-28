import { useState } from 'react'
import {
  formatTaskDate,
  isTaskOverdue,
  isTaskDueSoon,
} from '../utils/dates'

const PRIORITY_LABEL = {
  high: '高',
  medium: '中',
  low: '低',
}

function TaskItem({ task, onToggle, onDelete, onEdit }) {
  const [isEditing, setIsEditing] = useState(false)

  const [editForm, setEditForm] = useState({
    title: task.title,
    dueDate: task.dueDate,
    priority: task.priority,
  })

  function handleSave() {
    if (!editForm.title.trim()) {
      alert('任务名称不能为空')
      return
    }

    onEdit(task.id, {
      ...editForm,
      title: editForm.title.trim(),
    })

    setIsEditing(false)
  }

  function handleCancel() {
    setEditForm({
      title: task.title,
      dueDate: task.dueDate,
      priority: task.priority,
    })

    setIsEditing(false)
  }

  const overdue = isTaskOverdue(task)
  const dueSoon = isTaskDueSoon(task)

  return (
    <li className={task.completed ? 'task-item is-done' : 'task-item'}>
      {isEditing ? (
        <div className="task-body">
          <input
            type="text"
            value={editForm.title}
            onChange={(e) =>
              setEditForm({ ...editForm, title: e.target.value })
            }
            placeholder="任务名称"
            maxLength={80}
          />

          <input
            type="date"
            value={editForm.dueDate}
            onChange={(e) =>
              setEditForm({ ...editForm, dueDate: e.target.value })
            }
          />

          <select
            value={editForm.priority}
            onChange={(e) =>
              setEditForm({ ...editForm, priority: e.target.value })
            }
          >
            <option value="high">高优先级</option>
            <option value="medium">中优先级</option>
            <option value="low">低优先级</option>
          </select>

          <button type="button" className="btn-ghost" onClick={handleSave}>
            保存
          </button>

          <button type="button" className="btn-ghost" onClick={handleCancel}>
            取消
          </button>
        </div>
      ) : (
        <>
          <label className="task-check">
            <input
              type="checkbox"
              checked={task.completed}
              onChange={() => onToggle(task.id)}
            />
            <span className="sr-only">
              标记「{task.title}」为完成
            </span>
          </label>

          <div className="task-body">
            <p className="task-title">{task.title}</p >

            <div className="task-meta">
              <span className={`priority-chip priority-${task.priority}`}>
                优先级 {PRIORITY_LABEL[task.priority]}
              </span>

              <span
                className={
                  overdue
                    ? 'due-date is-overdue'
                    : dueSoon
                      ? 'due-date is-due-soon'
                      : 'due-date'
                }
              >
                {overdue
                  ? '已逾期 · '
                  : dueSoon
                    ? '即将到期 · '
                    : '截止 '}
                {formatTaskDate(task.dueDate)}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setEditForm({
                title: task.title,
                dueDate: task.dueDate,
                priority: task.priority,
              })
              setIsEditing(true)
            }}
          >
            编辑
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => onDelete(task.id)}
          >
            删除
          </button>
        </>
      )}
    </li>
  )
}

export default TaskItem
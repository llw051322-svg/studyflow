import { useState } from 'react'
import { validateTaskInput } from '../utils/validation'

const EMPTY_FORM = {
  title: '',
  dueDate: '',
  priority: 'medium',
}

function TaskForm({ onAdd }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
  }

  function handleSubmit(event) {
    event.preventDefault()

    const result = validateTaskInput(form)
    if (!result.isValid) {
      setErrors(result.errors)
      return
    }

    onAdd(result.values)
    setForm(EMPTY_FORM)
    setErrors({})
  }

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <div className="form-heading">
        <h2>添加学习任务</h2>
        <p>填写名称、截止日期和优先级后保存。</p>
      </div>

      <div className="form-grid">
        <label className="field field-wide">
          <span>任务名称</span>
          <input
            name="title"
            type="text"
            value={form.title}
            onChange={handleChange}
            placeholder="例如：复习线性代数第三章"
            maxLength={80}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'title-error' : undefined}
          />
          {errors.title ? (
            <p id="title-error" className="field-error">
              {errors.title}
            </p>
          ) : null}
        </label>

        <label className="field">
          <span>截止日期</span>
          <input
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={handleChange}
            aria-invalid={Boolean(errors.dueDate)}
            aria-describedby={errors.dueDate ? 'dueDate-error' : undefined}
          />
          {errors.dueDate ? (
            <p id="dueDate-error" className="field-error">
              {errors.dueDate}
            </p>
          ) : null}
        </label>

        <label className="field">
          <span>优先级</span>
          <select
            name="priority"
            value={form.priority}
            onChange={handleChange}
            aria-invalid={Boolean(errors.priority)}
            aria-describedby={errors.priority ? 'priority-error' : undefined}
          >
            <option value="high">高</option>
            <option value="medium">中</option>
            <option value="low">低</option>
          </select>
          {errors.priority ? (
            <p id="priority-error" className="field-error">
              {errors.priority}
            </p>
          ) : null}
        </label>
      </div>

      <button type="submit" className="btn-primary">
        添加任务
      </button>
    </form>
  )
}

export default TaskForm

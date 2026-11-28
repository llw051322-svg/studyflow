import { isValidDateString } from './dates'

const MAX_TITLE_LENGTH = 80

export function validateTaskInput({ title, dueDate, priority }) {
  const errors = {}
  const trimmedTitle = title.trim()

  if (!trimmedTitle) {
    errors.title = '请填写任务名称。'
  } else if (trimmedTitle.length > MAX_TITLE_LENGTH) {
    errors.title = `任务名称不能超过 ${MAX_TITLE_LENGTH} 个字符。`
  }

  if (!dueDate) {
    errors.dueDate = '请选择截止日期。'
  } else if (!isValidDateString(dueDate)) {
    errors.dueDate = '截止日期格式不正确，请选择有效日期。'
  }

  if (!['high', 'medium', 'low'].includes(priority)) {
    errors.priority = '请选择优先级：高、中或低。'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    values: {
      title: trimmedTitle,
      dueDate,
      priority,
    },
  }
}

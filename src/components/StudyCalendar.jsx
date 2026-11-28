import { useState } from 'react'
import { getLocalDateString } from '../utils/dates'

function StudyCalendar({ tasks }) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(null)

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const weekDays = ['日', '一', '二', '三', '四', '五', '六']

  function changeMonth(offset) {
    setCurrentDate(new Date(year, month + offset, 1))
    setSelectedDate(null)
  }

  function getDateString(day) {
    return [
      year,
      String(month + 1).padStart(2, '0'),
      String(day).padStart(2, '0'),
    ].join('-')
  }

  function getTasksForDay(day) {
    const date = getDateString(day)
    return tasks.filter((task) => task.dueDate === date)
  }

  // 每周任务统计
  const weeklyStats = tasks.reduce((stats, task) => {
    if (!task.dueDate) return stats

    const taskDate = new Date(`${task.dueDate}T00:00:00`)
    const startOfWeek = new Date(taskDate)
    startOfWeek.setDate(taskDate.getDate() - taskDate.getDay())

    const weekKey = [
      startOfWeek.getFullYear(),
      String(startOfWeek.getMonth() + 1).padStart(2, '0'),
      String(startOfWeek.getDate()).padStart(2, '0'),
    ].join('-')

    if (!stats[weekKey]) {
      stats[weekKey] = { total: 0, completed: 0 }
    }

    stats[weekKey].total += 1

    if (task.completed) {
      stats[weekKey].completed += 1
    }

    return stats
  }, {})

  // 本周学习概览
  const today = new Date()
  const currentWeekStart = new Date(today)
  currentWeekStart.setDate(today.getDate() - today.getDay())

  const currentWeekKey = [
    currentWeekStart.getFullYear(),
    String(currentWeekStart.getMonth() + 1).padStart(2, '0'),
    String(currentWeekStart.getDate()).padStart(2, '0'),
  ].join('-')

  const currentWeekStats = weeklyStats[currentWeekKey] || {
    total: 0,
    completed: 0,
  }

  const remainingTasks =
    currentWeekStats.total - currentWeekStats.completed

  const completionRate =
    currentWeekStats.total === 0
      ? 0
      : Math.round(
          (currentWeekStats.completed / currentWeekStats.total) * 100
        )

  // 最近7天任务完成趋势
  const last7Days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))

    const dateString = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')

    const dayTasks = tasks.filter(
      (task) => task.dueDate === dateString
    )

    return {
      date: dateString,
      total: dayTasks.length,
      completed: dayTasks.filter((task) => task.completed).length,
    }
  })

  const selectedTasks = selectedDate
    ? tasks.filter((task) => task.dueDate === selectedDate)
    : []

  return (
    <section className="study-calendar">
      {/* 日历标题 */}
      <div className="calendar-header">
        <button type="button" onClick={() => changeMonth(-1)}>
          上个月
        </button>

        <h2>{year}年{month + 1}月</h2>

        <div>
          <button
            type="button"
            onClick={() => {
              setCurrentDate(new Date())
              setSelectedDate(null)
            }}
          >
            回到今天
          </button>

          <button type="button" onClick={() => changeMonth(1)}>
            下个月
          </button>
        </div>
      </div>

      {/* 月历网格 */}
      <div className="calendar-grid">
        {weekDays.map((day) => (
          <div key={day} className="calendar-weekday">
            {day}
          </div>
        ))}

        {Array.from({ length: firstDay }, (_, index) => (
          <div key={`empty-${index}`} className="calendar-day empty" />
        ))}

        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1
          const date = getDateString(day)
          const isToday =
            date === getLocalDateString()
          const dayTasks = getTasksForDay(day)

          return (
            <button
              type="button"
              key={day}
              className={[
                'calendar-day',
                isToday ? 'is-today' : '',
                selectedDate === date ? 'is-selected' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => setSelectedDate(date)}
            >
              <span>{day}</span>

              {dayTasks.length > 0 && (
                <div className="calendar-task-count">
                  {dayTasks.length} 项任务 · 已完成{' '}
                  {dayTasks.filter((task) => task.completed).length} 项
                  · 完成率{' '}
                  {Math.round(
                    (dayTasks.filter((task) => task.completed).length /
                      dayTasks.length) * 100
                  )}%
                </div>
              )}

              <div className="calendar-tasks">
                {dayTasks.map((task) => (
                  <div
                    key={task.id}
                    className={
                      task.completed
                        ? 'calendar-task is-completed'
                        : `calendar-task priority-${task.priority}`
                    }
                    title={task.title}
                  >
                    {task.title}
                  </div>
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {/* 本周学习概览 */}
      <div className="current-week-overview">
        <h3>本周学习概览</h3>

        <p>任务总数：{currentWeekStats.total}</p >
        <p>已完成：{currentWeekStats.completed}</p >
        <p>剩余任务：{remainingTasks}</p >
        <p>完成率：{completionRate}%</p >

        <div className="weekly-progress">
          <div
            className="weekly-progress-fill"
            style={{ width: `${completionRate}%` }}
          />
        </div>
      </div>

      {/* 每周学习统计 */}
      <div className="calendar-weekly-stats">
        <h3>每周学习统计</h3>

        {Object.entries(weeklyStats)
          .sort(([weekA], [weekB]) => weekA.localeCompare(weekB))
          .map(([week, stats]) => {
            const rate = Math.round(
              (stats.completed / stats.total) * 100
            )

            return (
              <div key={week}>
                <p>本周开始：{week}</p >
                <p>任务总数：{stats.total}</p >
                <p>已完成：{stats.completed}</p >
                <p>完成率：{rate}%</p >

                <div className="weekly-progress">
                  <div
                    className="weekly-progress-fill"
                    style={{ width: `${rate}%` }}
                  />
                </div>
              </div>
            )
          })}
      </div>

      {/* 最近7天任务完成趋势 */}
      <div className="weekly-trend">
        <h3>近 7 天到期任务完成情况</h3>

        <div className="trend-list">
          {last7Days.map((day) => {
            const rate = day.total
              ? (day.completed / day.total) * 100
              : 0

            return (
              <div className="trend-item" key={day.date}>
                <span>{day.date.slice(5)}</span>

                <div className="trend-bar">
                  <div
                    className="trend-bar-fill"
                    style={{ width: `${rate}%` }}
                  />
                </div>

                <span>
                  {day.completed}/{day.total}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* 选中日期的任务 */}
      <div className="calendar-selected-tasks">
        {selectedDate && (
          <>
            <h3>{selectedDate} 的任务</h3>

            {selectedTasks.length > 0 ? (
              selectedTasks.map((task) => (
                <p key={task.id}>
                  {task.completed ? '✓' : '○'} {task.title}
                </p >
              ))
            ) : (
              <p>当天暂无任务</p >
            )}
          </>
        )}
      </div>
    </section>
  )
}

export default StudyCalendar
import EmptyState from './EmptyState'
import TaskItem from './TaskItem'

function TaskList({ tasks, hasTasks, query, filter, onToggle, onDelete, onEdit }) {
  if (tasks.length === 0) {
    return <EmptyState hasTasks={hasTasks} query={query} filter={filter} />
  }

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          onToggle={onToggle}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </ul>
  )
}

export default TaskList

import TaskItem from "./TaskItem";

function TaskSection({ emptyMessage, onDeleteTask, onToggleStatus, onUpdateTask, tasks, title }) {
  return (
    <section className="task-section">
      <div className="task-section-heading">
        <h3>{title}</h3>
        <span>{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="empty-state">{emptyMessage}</p>
      ) : (
        <div className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              onDeleteTask={onDeleteTask}
              onToggleStatus={onToggleStatus}
              onUpdateTask={onUpdateTask}
              task={task}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default TaskSection;

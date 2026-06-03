import { useState } from "react";
import {
  DATE_FORMATTER,
  REMINDER_OPTIONS,
  UPDATED_FORMATTER,
  formatReminder,
  parseDateKey,
} from "../lib/dateUtils";
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from "../lib/taskModel";

function getDueState(task) {
  if (task.status === "completed") {
    return "completed";
  }

  const dueTime = new Date(task.dueAt).getTime();
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;

  if (Number.isFinite(dueTime) && dueTime < Date.now()) {
    return "overdue";
  }

  if (task.date === todayKey) {
    return "today";
  }

  return "scheduled";
}

function getStatusLabel(dueState) {
  if (dueState === "completed") {
    return "Done";
  }

  if (dueState === "overdue") {
    return "Overdue";
  }

  if (dueState === "today") {
    return "Today";
  }

  return "Active";
}

function getReminderValue(reminderMinutes) {
  return reminderMinutes === null ? "none" : String(reminderMinutes);
}

function TaskItem({ onDeleteTask, onToggleStatus, onUpdateTask, task }) {
  const dueState = getDueState(task);
  const isCompleted = task.status === "completed";
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(() => ({
    title: task.title,
    description: task.description,
    date: task.date,
    time: task.time,
    priority: task.priority,
    category: task.category,
    reminderValue: getReminderValue(task.reminderMinutes),
  }));

  function resetEditDraft() {
    setEditDraft({
      title: task.title,
      description: task.description,
      date: task.date,
      time: task.time,
      priority: task.priority,
      category: task.category,
      reminderValue: getReminderValue(task.reminderMinutes),
    });
  }

  function handleEditClick() {
    resetEditDraft();
    setIsEditing(true);
  }

  function handleCancelEdit() {
    resetEditDraft();
    setIsEditing(false);
  }

  function handleDraftChange(fieldName, value) {
    setEditDraft((currentDraft) => ({
      ...currentDraft,
      [fieldName]: value,
    }));
  }

  function handleEditSubmit(event) {
    event.preventDefault();

    if (!editDraft.title.trim() || !editDraft.date) {
      return;
    }

    onUpdateTask(task.id, {
      title: editDraft.title.trim(),
      description: editDraft.description.trim(),
      date: editDraft.date,
      time: editDraft.time,
      priority: editDraft.priority,
      category: editDraft.category,
      reminderMinutes:
        editDraft.reminderValue === "none" ? null : Number(editDraft.reminderValue),
    });

    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <article className={`task-card task-card--editing is-${dueState}`}>
        <form className="task-edit-form" onSubmit={handleEditSubmit}>
          <div className="task-card-top">
            <div>
              <span className={`status-pill status-pill--${dueState}`}>
                Editing {getStatusLabel(dueState).toLowerCase()}
              </span>
              <h3>Edit task</h3>
            </div>
          </div>

          <label>
            <span>Title</span>
            <input
              onChange={(event) => handleDraftChange("title", event.target.value)}
              type="text"
              value={editDraft.title}
            />
          </label>

          <label>
            <span>Description</span>
            <textarea
              onChange={(event) => handleDraftChange("description", event.target.value)}
              value={editDraft.description}
            />
          </label>

          <div className="form-grid">
            <label>
              <span>Date</span>
              <input
                onChange={(event) => handleDraftChange("date", event.target.value)}
                type="date"
                value={editDraft.date}
              />
            </label>

            <label>
              <span>Time</span>
              <input
                onChange={(event) => handleDraftChange("time", event.target.value)}
                type="time"
                value={editDraft.time}
              />
            </label>
          </div>

          <label>
            <span>Reminder</span>
            <select
              onChange={(event) => handleDraftChange("reminderValue", event.target.value)}
              value={editDraft.reminderValue}
            >
              {REMINDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="form-grid">
            <label>
              <span>Priority</span>
              <select
                onChange={(event) => handleDraftChange("priority", event.target.value)}
                value={editDraft.priority}
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Category</span>
              <select
                onChange={(event) => handleDraftChange("category", event.target.value)}
                value={editDraft.category}
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="task-actions">
            <button className="primary-btn" type="submit">
              Save changes
            </button>
            <button className="secondary-btn" onClick={handleCancelEdit} type="button">
              Cancel
            </button>
          </div>
        </form>
      </article>
    );
  }

  return (
    <article className={`task-card is-${dueState}`}>
      <div className="task-card-top">
        <div>
          <span className={`status-pill status-pill--${dueState}`}>
            {getStatusLabel(dueState)}
          </span>
          <h3>{task.title}</h3>
        </div>

        <span className="task-time">{task.time || "All day"}</span>
      </div>

      {task.description ? <p>{task.description}</p> : null}

      <div className="task-meta">
        <span>{DATE_FORMATTER.format(parseDateKey(task.date))}</span>
        <span className={`priority-chip priority-chip--${task.priority}`}>
          {task.priority}
        </span>
        <span>{task.category}</span>
        <span>{formatReminder(task.reminderMinutes)}</span>
        {task.reminderSent ? <span>Reminder sent</span> : null}
        {task.updatedAt ? (
          <span>Updated {UPDATED_FORMATTER.format(new Date(task.updatedAt))}</span>
        ) : null}
      </div>

      <div className="task-actions">
        <button className="secondary-btn" onClick={handleEditClick} type="button">
          Edit
        </button>

        <button className="secondary-btn" onClick={() => onToggleStatus(task.id)} type="button">
          {isCompleted ? "Restore" : "Complete"}
        </button>

        <button className="danger-btn" onClick={() => onDeleteTask(task.id)} type="button">
          Delete
        </button>
      </div>
    </article>
  );
}

export default TaskItem;

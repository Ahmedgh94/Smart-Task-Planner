import { useEffect, useMemo, useState } from "react";
import { REMINDER_OPTIONS } from "../lib/dateUtils";
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from "../lib/taskModel";

function getPermissionLabel(permission) {
  if (permission === "granted") {
    return "Browser reminders on";
  }

  if (permission === "denied") {
    return "Browser reminders blocked";
  }

  if (permission === "unsupported") {
    return "Local reminders only";
  }

  return "Browser reminders off";
}

function TaskForm({ notificationPermission, onAddTask, onRequestNotifications, selectedDate }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(selectedDate);
  const [time, setTime] = useState("");
  const [reminderValue, setReminderValue] = useState("none");
  const [priority, setPriority] = useState("medium");
  const [category, setCategory] = useState("General");

  useEffect(() => {
    setDate(selectedDate);
  }, [selectedDate]);

  const permissionLabel = useMemo(
    () => getPermissionLabel(notificationPermission),
    [notificationPermission],
  );

  function handleSubmit(event) {
    event.preventDefault();

    if (!title.trim() || !date) {
      return;
    }

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      date,
      time,
      priority,
      category,
      reminderMinutes: reminderValue === "none" ? null : Number(reminderValue),
    });

    setTitle("");
    setDescription("");
    setTime("");
    setReminderValue("none");
    setPriority("medium");
    setCategory("General");
  }

  const canRequestNotifications =
    reminderValue !== "none" && notificationPermission === "default";

  return (
    <section className="panel task-form-panel">
      <div className="panel-heading">
        <p className="eyebrow">New task</p>
        <h2>Plan an item</h2>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <label>
          <span>Title</span>
          <input
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Example: Project review"
            type="text"
            value={title}
          />
        </label>

        <label>
          <span>Description</span>
          <textarea
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add notes, context, or a short checklist"
            value={description}
          />
        </label>

        <div className="form-grid">
          <label>
            <span>Date</span>
            <input
              onChange={(event) => setDate(event.target.value)}
              type="date"
              value={date}
            />
          </label>

          <label>
            <span>Time</span>
            <input
              onChange={(event) => setTime(event.target.value)}
              type="time"
              value={time}
            />
          </label>
        </div>

        <label>
          <span>Reminder</span>
          <select
            onChange={(event) => setReminderValue(event.target.value)}
            value={reminderValue}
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
              onChange={(event) => setPriority(event.target.value)}
              value={priority}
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
              onChange={(event) => setCategory(event.target.value)}
              value={category}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="form-footer">
          <span className={`permission-chip permission-chip--${notificationPermission}`}>
            {permissionLabel}
          </span>

          {canRequestNotifications ? (
            <button className="ghost-btn" onClick={onRequestNotifications} type="button">
              Enable
            </button>
          ) : null}

          <button className="primary-btn" type="submit">
            <span aria-hidden="true">+</span>
            Add task
          </button>
        </div>
      </form>
    </section>
  );
}

export default TaskForm;

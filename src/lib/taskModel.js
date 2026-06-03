import {
  buildDueAt,
  buildReminderAt,
  dateTimeFromDueAt,
  getDateKey,
  normalizeReminder,
} from "./dateUtils";

export const STORAGE_KEY = "smart-task-planner.tasks";
export const LEGACY_STORAGE_KEY = "tasks";

export const PRIORITY_OPTIONS = [
  { label: "Low", value: "low" },
  { label: "Medium", value: "medium" },
  { label: "High", value: "high" },
];

export const CATEGORY_OPTIONS = ["General", "Work", "Personal", "Study", "Health"];

export const DEFAULT_FILTERS = {
  search: "",
  status: "all",
  priority: "all",
  category: "all",
};

function createLocalId() {
  return globalThis.crypto?.randomUUID?.() || `local-${Date.now()}-${Math.random()}`;
}

function normalizePriority(value) {
  return ["low", "medium", "high"].includes(value) ? value : "medium";
}

function normalizeCategory(value) {
  return value?.trim() || "General";
}

function normalizeStatus(value) {
  return value === "completed" ? "completed" : "current";
}

function reminderFromRows(taskRow, reminders = []) {
  const sortedReminders = reminders
    .filter((reminder) => reminder.task_id === taskRow.id)
    .sort((first, second) => {
      if (first.status === "pending" && second.status !== "pending") {
        return -1;
      }

      if (first.status !== "pending" && second.status === "pending") {
        return 1;
      }

      return new Date(second.created_at || 0).getTime() - new Date(first.created_at || 0).getTime();
    });

  return sortedReminders[0] || null;
}

export function normalizeTask(task) {
  const createdAt = task.createdAt || task.created_at || new Date().toISOString();
  const allDay = Boolean(task.allDay ?? task.all_day ?? !task.time);
  const sourceDueAt = task.dueAt || task.due_at || task.createdAt || task.created_at;
  const sourceDate = sourceDueAt ? new Date(sourceDueAt) : new Date(createdAt);
  const fallbackDate = Number.isNaN(sourceDate.getTime()) ? new Date() : sourceDate;
  const fallbackDateKey = getDateKey(fallbackDate);
  const date = task.date || task.dueDate || fallbackDateKey;
  const time = typeof task.time === "string" ? task.time : "";
  const reminderMinutes = normalizeReminder(task.reminderMinutes ?? task.offset_minutes);
  const dueAt = task.dueAt || task.due_at || buildDueAt(date, time);
  const reminderAt =
    task.reminderAt || task.remind_at || buildReminderAt(dueAt, reminderMinutes, date, time);

  return {
    id: task.id || createLocalId(),
    userId: task.userId || task.user_id || null,
    title: task.title || "Untitled task",
    description: task.description || "",
    status: normalizeStatus(task.status),
    date,
    time,
    allDay,
    dueAt,
    priority: normalizePriority(task.priority),
    category: normalizeCategory(task.category),
    reminderMinutes,
    reminderAt,
    reminderSent: Boolean(task.reminderSent || task.status === "sent"),
    reminderStatus: task.reminderStatus || task.reminder_status || null,
    createdAt,
    updatedAt: task.updatedAt || task.updated_at || null,
    completedAt: task.completedAt || task.completed_at || null,
  };
}

export function createTaskFromDraft(taskDraft, userId = null) {
  const time = taskDraft.time || "";
  const dueAt = buildDueAt(taskDraft.date, time);
  const reminderMinutes = normalizeReminder(taskDraft.reminderMinutes);
  const reminderAt = buildReminderAt(dueAt, reminderMinutes, taskDraft.date, time);

  return normalizeTask({
    id: createLocalId(),
    userId,
    title: taskDraft.title,
    description: taskDraft.description,
    status: "current",
    date: taskDraft.date,
    time,
    allDay: !time,
    dueAt,
    priority: taskDraft.priority,
    category: taskDraft.category,
    reminderMinutes,
    reminderAt,
    reminderSent: false,
    reminderStatus: reminderMinutes === null ? null : "pending",
    createdAt: new Date().toISOString(),
    updatedAt: null,
    completedAt: null,
  });
}

export function updateTaskWithDraft(task, taskDraft) {
  const time = taskDraft.time || "";
  const dueAt = buildDueAt(taskDraft.date, time);
  const reminderMinutes = normalizeReminder(taskDraft.reminderMinutes);
  const reminderAt = buildReminderAt(dueAt, reminderMinutes, taskDraft.date, time);
  const reminderChanged =
    task.date !== taskDraft.date ||
    task.time !== time ||
    task.reminderMinutes !== reminderMinutes ||
    task.reminderAt !== reminderAt;

  return normalizeTask({
    ...task,
    title: taskDraft.title,
    description: taskDraft.description,
    date: taskDraft.date,
    time,
    allDay: !time,
    dueAt,
    priority: taskDraft.priority,
    category: taskDraft.category,
    reminderMinutes,
    reminderAt,
    reminderSent: reminderChanged ? false : task.reminderSent,
    reminderStatus: reminderMinutes === null ? null : "pending",
    updatedAt: new Date().toISOString(),
  });
}

export function taskRowToTask(taskRow, reminderRows = []) {
  const reminder = reminderFromRows(taskRow, reminderRows);
  const dateTime = dateTimeFromDueAt(taskRow.due_at, taskRow.all_day);
  const reminderStatus = reminder?.status || null;

  return normalizeTask({
    id: taskRow.id,
    userId: taskRow.user_id,
    title: taskRow.title,
    description: taskRow.description,
    status: taskRow.status,
    date: dateTime.date,
    time: dateTime.time,
    allDay: taskRow.all_day,
    dueAt: taskRow.due_at,
    priority: taskRow.priority,
    category: taskRow.category,
    reminderMinutes: reminder?.offset_minutes ?? null,
    reminderAt: reminder?.remind_at || null,
    reminderSent: reminderStatus === "sent",
    reminderStatus,
    createdAt: taskRow.created_at,
    updatedAt: taskRow.updated_at,
    completedAt: taskRow.completed_at,
  });
}

export function rowsToTasks(taskRows = [], reminderRows = []) {
  return taskRows.map((taskRow) => taskRowToTask(taskRow, reminderRows));
}

export function taskToRow(task, userId) {
  return {
    user_id: userId,
    title: task.title,
    description: task.description,
    status: task.status,
    due_at: task.dueAt,
    all_day: task.allDay,
    priority: task.priority,
    category: task.category,
    completed_at: task.completedAt,
  };
}

export function taskToReminderRow(task, userId) {
  if (task.reminderMinutes === null || !task.reminderAt) {
    return null;
  }

  return {
    task_id: task.id,
    user_id: userId,
    channel: "email",
    offset_minutes: task.reminderMinutes,
    remind_at: task.reminderAt,
    status: "pending",
  };
}

export function loadLocalTasks() {
  try {
    const storedTasks =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    const parsedTasks = storedTasks ? JSON.parse(storedTasks) : [];

    return Array.isArray(parsedTasks) ? parsedTasks.map(normalizeTask) : [];
  } catch (error) {
    console.error("Error loading tasks from localStorage:", error);
    return [];
  }
}

export function saveLocalTasks(tasks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export function hasLocalTasks() {
  return loadLocalTasks().length > 0;
}

export function matchesTaskFilters(task, filters) {
  const searchText = filters.search.trim().toLowerCase();
  const searchable = `${task.title} ${task.description} ${task.category}`.toLowerCase();
  const matchesSearch = !searchText || searchable.includes(searchText);
  const matchesStatus = filters.status === "all" || task.status === filters.status;
  const matchesPriority = filters.priority === "all" || task.priority === filters.priority;
  const matchesCategory = filters.category === "all" || task.category === filters.category;

  return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
}

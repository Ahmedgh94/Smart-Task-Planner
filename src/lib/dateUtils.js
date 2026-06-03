export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const MAX_TIMEOUT = 2147483647;

export const MONTH_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
});

export const LONG_DATE_FORMATTER = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

export const DATE_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});

export const UPDATED_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const REMINDER_OPTIONS = [
  { label: "No reminder", value: "none" },
  { label: "At task time", value: "0" },
  { label: "10 minutes before", value: "10" },
  { label: "30 minutes before", value: "30" },
  { label: "1 hour before", value: "60" },
  { label: "1 day before", value: "1440" },
];

export function pad(value) {
  return String(value).padStart(2, "0");
}

export function getDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

export function addMonths(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function getMonthGrid(visibleMonth) {
  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = addDays(firstDay, -mondayOffset);

  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

export function buildDueAt(dateKey, timeValue) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hours, minutes] = timeValue ? timeValue.split(":").map(Number) : [23, 59];

  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

export function buildReminderAt(dueAt, reminderMinutes, dateKey, timeValue) {
  if (reminderMinutes === null) {
    return null;
  }

  const reminderDate = dateKey && !timeValue ? parseDateKey(dateKey) : new Date(dueAt);

  if (dateKey && !timeValue) {
    reminderDate.setHours(9, 0, 0, 0);
  }

  reminderDate.setMinutes(reminderDate.getMinutes() - reminderMinutes);
  return reminderDate.toISOString();
}

export function dateTimeFromDueAt(dueAt, allDay = false) {
  const dueDate = new Date(dueAt);

  if (Number.isNaN(dueDate.getTime())) {
    const fallback = new Date();
    return {
      date: getDateKey(fallback),
      time: "",
    };
  }

  return {
    date: getDateKey(dueDate),
    time: allDay ? "" : `${pad(dueDate.getHours())}:${pad(dueDate.getMinutes())}`,
  };
}

export function normalizeReminder(value) {
  if (value === null || value === undefined || value === "" || value === "none") {
    return null;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export function formatReminder(minutes) {
  if (minutes === null) {
    return "No reminder";
  }

  if (minutes === 0) {
    return "At task time";
  }

  if (minutes < 60) {
    return `${minutes} min before`;
  }

  if (minutes === 60) {
    return "1 hour before";
  }

  if (minutes === 1440) {
    return "1 day before";
  }

  return `${minutes} min before`;
}

export function sortTasksByDueDate(firstTask, secondTask) {
  return new Date(firstTask.dueAt).getTime() - new Date(secondTask.dueAt).getTime();
}

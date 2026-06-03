import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Login from "./components/Login";
import TaskFilters from "./components/TaskFilters";
import TaskForm from "./components/Taskform";
import TaskSection from "./components/TaskSection";
import {
  LONG_DATE_FORMATTER,
  MAX_TIMEOUT,
  MONTH_FORMATTER,
  WEEKDAYS,
  addMonths,
  getDateKey,
  getMonthGrid,
  parseDateKey,
  sortTasksByDueDate,
} from "./lib/dateUtils";
import {
  DEFAULT_FILTERS,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  createTaskFromDraft,
  hasLocalTasks,
  loadLocalTasks,
  matchesTaskFilters,
  saveLocalTasks,
  updateTaskWithDraft,
} from "./lib/taskModel";
import {
  createRemoteTask,
  deleteRemoteTask,
  ensureProfile,
  fetchTasks,
  importLocalTasks,
  toggleRemoteTaskStatus,
  updateRemoteTask,
} from "./lib/taskRepository";
import { isSupabaseConfigured, supabase } from "./lib/supabaseClient";

function App() {
  const todayKey = getDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [visibleMonth, setVisibleMonth] = useState(parseDateKey(todayKey));
  const [tasks, setTasks] = useState(loadLocalTasks);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [lastReminder, setLastReminder] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [appMessage, setAppMessage] = useState("");
  const [localImportAvailable, setLocalImportAvailable] = useState(hasLocalTasks);
  const [isImporting, setIsImporting] = useState(false);
  const deliveredReminders = useRef(new Set());
  const isRemoteMode = isSupabaseConfigured && Boolean(session?.user);
  const [notificationPermission, setNotificationPermission] = useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }

    return window.Notification.permission;
  });

  const loadRemoteTasks = useCallback(async () => {
    if (!session?.user) {
      return;
    }

    setTasksLoading(true);

    try {
      await ensureProfile(session.user);
      const remoteTasks = await fetchTasks();
      setTasks(remoteTasks);
      setLocalImportAvailable(hasLocalTasks());
      setSyncError("");
    } catch (error) {
      setSyncError(error.message || "Could not load your tasks from Supabase.");
    } finally {
      setTasksLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) {
        return;
      }

      if (error) {
        setSyncError(error.message);
      }

      setSession(data.session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);

      if (event === "SIGNED_OUT") {
        setTasks([]);
        setAppMessage("");
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      saveLocalTasks(tasks);
    }
  }, [tasks]);

  useEffect(() => {
    if (isRemoteMode) {
      loadRemoteTasks();
    }
  }, [isRemoteMode, loadRemoteTasks]);

  useEffect(() => {
    const now = Date.now();
    const timers = [];

    function deliverReminder(task) {
      if (deliveredReminders.current.has(task.id)) {
        return;
      }

      deliveredReminders.current.add(task.id);

      const dueLabel = `${LONG_DATE_FORMATTER.format(parseDateKey(task.date))}${
        task.time ? ` at ${task.time}` : ""
      }`;

      if (notificationPermission === "granted" && "Notification" in window) {
        new window.Notification("Task reminder", {
          body: `${task.title} - ${dueLabel}`,
        });
      }

      setLastReminder({
        id: task.id,
        title: task.title,
        dueLabel,
      });

      if (!isRemoteMode) {
        setTasks((currentTasks) =>
          currentTasks.map((currentTask) =>
            currentTask.id === task.id ? { ...currentTask, reminderSent: true } : currentTask,
          ),
        );
      }
    }

    tasks
      .filter(
        (task) =>
          task.status === "current" &&
          task.reminderAt &&
          !task.reminderSent &&
          !deliveredReminders.current.has(task.id),
      )
      .forEach((task) => {
        const reminderTime = new Date(task.reminderAt).getTime();
        const delay = reminderTime - now;

        if (delay <= 0) {
          deliverReminder(task);
          return;
        }

        if (delay <= MAX_TIMEOUT) {
          timers.push(window.setTimeout(() => deliverReminder(task), delay));
        }
      });

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [isRemoteMode, notificationPermission, tasks]);

  const calendarDays = useMemo(() => getMonthGrid(visibleMonth), [visibleMonth]);
  const filteredTasks = useMemo(
    () => tasks.filter((task) => matchesTaskFilters(task, filters)),
    [filters, tasks],
  );

  const tasksByDate = useMemo(
    () =>
      filteredTasks.reduce((groupedTasks, task) => {
        groupedTasks[task.date] = groupedTasks[task.date] || [];
        groupedTasks[task.date].push(task);
        return groupedTasks;
      }, {}),
    [filteredTasks],
  );

  const currentTasks = useMemo(
    () => filteredTasks.filter((task) => task.status === "current").sort(sortTasksByDueDate),
    [filteredTasks],
  );

  const completedTasks = useMemo(
    () => filteredTasks.filter((task) => task.status === "completed").sort(sortTasksByDueDate),
    [filteredTasks],
  );

  const selectedCurrentTasks = useMemo(
    () => currentTasks.filter((task) => task.date === selectedDate),
    [currentTasks, selectedDate],
  );

  const selectedCompletedTasks = useMemo(
    () => completedTasks.filter((task) => task.date === selectedDate),
    [completedTasks, selectedDate],
  );

  const upcomingTasks = useMemo(() => currentTasks.slice(0, 5), [currentTasks]);
  const categories = useMemo(() => tasks.map((task) => task.category), [tasks]);

  const stats = useMemo(
    () => ({
      planned: tasks.length,
      today: tasks.filter((task) => task.date === todayKey && task.status === "current").length,
      completed: tasks.filter((task) => task.status === "completed").length,
      reminders: tasks.filter(
        (task) =>
          task.status === "current" &&
          task.reminderMinutes !== null &&
          task.reminderStatus !== "sent",
      ).length,
    }),
    [tasks, todayKey],
  );

  async function handleSignIn(email) {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      throw error;
    }
  }

  async function handleSignOut() {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
  }

  async function handleAddTask(taskDraft) {
    const newTask = createTaskFromDraft(taskDraft, session?.user?.id || null);

    if (isRemoteMode) {
      setTasksLoading(true);

      try {
        await createRemoteTask(newTask, session.user.id);
        await loadRemoteTasks();
        setSelectedDate(taskDraft.date);
        setVisibleMonth(parseDateKey(taskDraft.date));
      } catch (error) {
        setSyncError(error.message || "Could not create the task.");
      } finally {
        setTasksLoading(false);
      }

      return;
    }

    setTasks((currentTaskList) => [newTask, ...currentTaskList]);
    setSelectedDate(taskDraft.date);
    setVisibleMonth(parseDateKey(taskDraft.date));
  }

  async function handleDeleteTask(taskId) {
    if (isRemoteMode) {
      setTasksLoading(true);

      try {
        await deleteRemoteTask(taskId);
        await loadRemoteTasks();
      } catch (error) {
        setSyncError(error.message || "Could not delete the task.");
      } finally {
        setTasksLoading(false);
      }

      return;
    }

    setTasks((currentTaskList) => currentTaskList.filter((task) => task.id !== taskId));
  }

  async function handleUpdateTask(taskId, taskDraft) {
    const existingTask = tasks.find((task) => task.id === taskId);

    if (!existingTask) {
      return;
    }

    const updatedTask = updateTaskWithDraft(existingTask, taskDraft);
    deliveredReminders.current.delete(taskId);

    if (isRemoteMode) {
      setTasksLoading(true);

      try {
        await updateRemoteTask(updatedTask, session.user.id);
        await loadRemoteTasks();
        setSelectedDate(taskDraft.date);
        setVisibleMonth(parseDateKey(taskDraft.date));
      } catch (error) {
        setSyncError(error.message || "Could not update the task.");
      } finally {
        setTasksLoading(false);
      }

      return;
    }

    setTasks((currentTaskList) =>
      currentTaskList.map((task) => (task.id === taskId ? updatedTask : task)),
    );
    setSelectedDate(taskDraft.date);
    setVisibleMonth(parseDateKey(taskDraft.date));
  }

  async function handleToggleStatus(taskId) {
    const targetTask = tasks.find((task) => task.id === taskId);

    if (!targetTask) {
      return;
    }

    if (isRemoteMode) {
      setTasksLoading(true);

      try {
        await toggleRemoteTaskStatus(targetTask);
        await loadRemoteTasks();
      } catch (error) {
        setSyncError(error.message || "Could not update the task status.");
      } finally {
        setTasksLoading(false);
      }

      return;
    }

    setTasks((currentTaskList) =>
      currentTaskList.map((task) => {
        if (task.id !== taskId) {
          return task;
        }

        const isCompleting = task.status === "current";

        return {
          ...task,
          status: isCompleting ? "completed" : "current",
          completedAt: isCompleting ? new Date().toISOString() : null,
          reminderSent: isCompleting ? task.reminderSent : false,
        };
      }),
    );
  }

  async function handleImportLocalTasks() {
    if (!isRemoteMode) {
      return;
    }

    const localTasks = loadLocalTasks();

    if (localTasks.length === 0) {
      setLocalImportAvailable(false);
      return;
    }

    setIsImporting(true);

    try {
      await importLocalTasks(localTasks, session.user.id);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      setLocalImportAvailable(false);
      setAppMessage("Imported your local MVP tasks into your synced planner.");
      await loadRemoteTasks();
    } catch (error) {
      setSyncError(error.message || "Could not import local tasks.");
    } finally {
      setIsImporting(false);
    }
  }

  async function handleNotificationRequest() {
    if (notificationPermission === "unsupported" || !("Notification" in window)) {
      return;
    }

    const permission = await window.Notification.requestPermission();
    setNotificationPermission(permission);
  }

  function goToToday() {
    setSelectedDate(todayKey);
    setVisibleMonth(parseDateKey(todayKey));
  }

  function moveMonth(amount) {
    setVisibleMonth((currentMonth) => addMonths(currentMonth, amount));
  }

  const selectedDateLabel = LONG_DATE_FORMATTER.format(parseDateKey(selectedDate));
  const notificationButtonLabel = {
    default: "Enable browser reminders",
    denied: "Browser reminders blocked",
    granted: "Browser reminders enabled",
    unsupported: "Browser reminders unavailable",
  }[notificationPermission];

  if (authLoading) {
    return (
      <main className="auth-shell">
        <section className="auth-panel">
          <p className="eyebrow">Loading</p>
          <h1>Smart Task Planner</h1>
          <p>Checking your session...</p>
        </section>
      </main>
    );
  }

  if (isSupabaseConfigured && !session) {
    return <Login onSignIn={handleSignIn} />;
  }

  return (
    <div className="app">
      <header className="app-topbar">
        <div>
          <p className="eyebrow">Calendar task planner</p>
          <h1>Smart Task Planner</h1>
          <p>Plan your workload by date, keep the day visible, and stay ahead of reminders.</p>
        </div>

        <div className="topbar-actions">
          <span className={`mode-chip ${isRemoteMode ? "mode-chip--synced" : ""}`}>
            {isRemoteMode ? "Synced planner" : "Local MVP"}
          </span>

          <button
            className="notification-button"
            type="button"
            onClick={handleNotificationRequest}
            disabled={
              notificationPermission === "granted" || notificationPermission === "unsupported"
            }
          >
            {notificationButtonLabel}
          </button>

          {isRemoteMode ? (
            <button className="secondary-btn" onClick={handleSignOut} type="button">
              Sign out
            </button>
          ) : null}
        </div>
      </header>

      {!isSupabaseConfigured ? (
        <aside className="app-banner">
          Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable login, database sync,
          and email reminders.
        </aside>
      ) : null}

      {appMessage ? <aside className="app-banner app-banner--success">{appMessage}</aside> : null}
      {syncError ? <aside className="app-banner app-banner--danger">{syncError}</aside> : null}

      {localImportAvailable && isRemoteMode ? (
        <aside className="import-banner">
          <div>
            <strong>Local tasks found</strong>
            <span>Move your MVP tasks from this browser into your Supabase account.</span>
          </div>
          <button
            className="primary-btn"
            disabled={isImporting}
            onClick={handleImportLocalTasks}
            type="button"
          >
            {isImporting ? "Importing..." : "Import local tasks"}
          </button>
        </aside>
      ) : null}

      {lastReminder ? (
        <aside className="reminder-strip" aria-live="polite">
          <span>Reminder</span>
          <strong>{lastReminder.title}</strong>
          <small>{lastReminder.dueLabel}</small>
        </aside>
      ) : null}

      <section className="stats-grid" aria-label="Planner summary">
        <div className="stat-card">
          <span>Planned</span>
          <strong>{stats.planned}</strong>
        </div>
        <div className="stat-card stat-card--accent">
          <span>Today</span>
          <strong>{stats.today}</strong>
        </div>
        <div className="stat-card stat-card--success">
          <span>Completed</span>
          <strong>{stats.completed}</strong>
        </div>
        <div className="stat-card stat-card--warning">
          <span>Reminders</span>
          <strong>{stats.reminders}</strong>
        </div>
      </section>

      <TaskFilters categories={categories} filters={filters} onChange={setFilters} />

      {tasksLoading ? <p className="loading-row">Syncing planner data...</p> : null}

      <main className="planner-layout">
        <aside className="planner-sidebar">
          <TaskForm
            notificationPermission={notificationPermission}
            onAddTask={handleAddTask}
            onRequestNotifications={handleNotificationRequest}
            selectedDate={selectedDate}
          />

          <section className="panel">
            <div className="panel-heading">
              <p className="eyebrow">Focus queue</p>
              <h2>Next up</h2>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="empty-state">No active tasks match the current filters.</p>
            ) : (
              <div className="upcoming-list">
                {upcomingTasks.map((task) => (
                  <button
                    className="upcoming-item"
                    key={task.id}
                    onClick={() => {
                      setSelectedDate(task.date);
                      setVisibleMonth(parseDateKey(task.date));
                    }}
                    type="button"
                  >
                    <span>{task.title}</span>
                    <small>
                      {LONG_DATE_FORMATTER.format(parseDateKey(task.date))}
                      {task.time ? ` at ${task.time}` : ""} · {task.priority} · {task.category}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </section>
        </aside>

        <section className="calendar-panel" aria-label="Monthly calendar">
          <div className="calendar-toolbar">
            <div>
              <p className="eyebrow">Month view</p>
              <h2>{MONTH_FORMATTER.format(visibleMonth)}</h2>
            </div>

            <div className="calendar-actions">
              <button aria-label="Previous month" onClick={() => moveMonth(-1)} type="button">
                &lt;
              </button>
              <button onClick={goToToday} type="button">
                Today
              </button>
              <button aria-label="Next month" onClick={() => moveMonth(1)} type="button">
                &gt;
              </button>
            </div>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAYS.map((weekday) => (
              <span key={weekday}>{weekday}</span>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarDays.map((date) => {
              const dateKey = getDateKey(date);
              const dayTasks = tasksByDate[dateKey] || [];
              const activeCount = dayTasks.filter((task) => task.status === "current").length;
              const completedCount = dayTasks.length - activeCount;
              const hasReminder = dayTasks.some(
                (task) => task.reminderMinutes !== null && task.status === "current",
              );
              const hasHighPriority = dayTasks.some((task) => task.priority === "high");
              const isCurrentMonth = date.getMonth() === visibleMonth.getMonth();
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;

              return (
                <button
                  className={[
                    "calendar-day",
                    isCurrentMonth ? "" : "is-outside",
                    isSelected ? "is-selected" : "",
                    isToday ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  type="button"
                >
                  <span className="day-number">{date.getDate()}</span>
                  <span className="day-summary">
                    {dayTasks.length > 0
                      ? `${dayTasks.length} task${dayTasks.length > 1 ? "s" : ""}`
                      : ""}
                  </span>
                  <span className="task-dots" aria-hidden="true">
                    {activeCount > 0 ? <span className="dot dot--active" /> : null}
                    {completedCount > 0 ? <span className="dot dot--done" /> : null}
                    {hasReminder ? <span className="dot dot--reminder" /> : null}
                    {hasHighPriority ? <span className="dot dot--high" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="agenda-panel">
          <div className="agenda-heading">
            <p className="eyebrow">Selected day</p>
            <h2>{selectedDateLabel}</h2>
            <span>
              {selectedCurrentTasks.length} active, {selectedCompletedTasks.length} completed
            </span>
          </div>

          <TaskSection
            emptyMessage="No active tasks match this date and filter set."
            onDeleteTask={handleDeleteTask}
            onToggleStatus={handleToggleStatus}
            onUpdateTask={handleUpdateTask}
            tasks={selectedCurrentTasks}
            title="Active tasks"
          />

          <TaskSection
            emptyMessage="No completed tasks match this date and filter set."
            onDeleteTask={handleDeleteTask}
            onToggleStatus={handleToggleStatus}
            onUpdateTask={handleUpdateTask}
            tasks={selectedCompletedTasks}
            title="Completed tasks"
          />
        </aside>
      </main>
    </div>
  );
}

export default App;

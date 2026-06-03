import { rowsToTasks, taskToReminderRow, taskToRow } from "./taskModel";
import { supabase } from "./supabaseClient";

function assertSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
}

function throwIfError(error) {
  if (error) {
    throw error;
  }
}

export async function ensureProfile(user) {
  assertSupabase();

  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    },
    { onConflict: "id" },
  );

  throwIfError(error);
}

export async function fetchTasks() {
  assertSupabase();

  const { data: taskRows, error: taskError } = await supabase
    .from("tasks")
    .select("*")
    .order("due_at", { ascending: true });

  throwIfError(taskError);

  const { data: reminderRows, error: reminderError } = await supabase
    .from("task_reminders")
    .select("*")
    .order("created_at", { ascending: false });

  throwIfError(reminderError);

  return rowsToTasks(taskRows || [], reminderRows || []);
}

export async function createRemoteTask(task, userId) {
  assertSupabase();

  const { data: taskRow, error: taskError } = await supabase
    .from("tasks")
    .insert(taskToRow(task, userId))
    .select()
    .single();

  throwIfError(taskError);

  const taskWithRemoteId = { ...task, id: taskRow.id, userId };
  const reminderRow = taskToReminderRow(taskWithRemoteId, userId);

  if (reminderRow) {
    const { error: reminderError } = await supabase
      .from("task_reminders")
      .insert(reminderRow);

    throwIfError(reminderError);
  }
}

export async function updateRemoteTask(task, userId) {
  assertSupabase();

  const { error: taskError } = await supabase
    .from("tasks")
    .update(taskToRow(task, userId))
    .eq("id", task.id)
    .select()
    .single();

  throwIfError(taskError);

  const { error: deleteReminderError } = await supabase
    .from("task_reminders")
    .delete()
    .eq("task_id", task.id)
    .eq("status", "pending");

  throwIfError(deleteReminderError);

  const reminderRow = taskToReminderRow(task, userId);

  if (reminderRow) {
    const { error: reminderError } = await supabase
      .from("task_reminders")
      .insert(reminderRow);

    throwIfError(reminderError);
  }
}

export async function deleteRemoteTask(taskId) {
  assertSupabase();

  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  throwIfError(error);
}

export async function toggleRemoteTaskStatus(task) {
  assertSupabase();

  const isCompleting = task.status === "current";
  const { error } = await supabase
    .from("tasks")
    .update({
      status: isCompleting ? "completed" : "current",
      completed_at: isCompleting ? new Date().toISOString() : null,
    })
    .eq("id", task.id);

  throwIfError(error);
}

export async function importLocalTasks(localTasks, userId) {
  assertSupabase();

  for (const task of localTasks) {
    await createRemoteTask(task, userId);
  }
}

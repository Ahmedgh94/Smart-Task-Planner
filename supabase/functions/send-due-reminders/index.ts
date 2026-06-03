import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";

type ReminderRow = {
  id: string;
  task_id: string;
  user_id: string;
  offset_minutes: number | null;
  remind_at: string;
};

type TaskRow = {
  id: string;
  title: string;
  description: string;
  status: string;
  due_at: string;
  all_day: boolean;
};

type ProfileRow = {
  email: string | null;
  timezone: string | null;
};

const jsonHeaders = {
  "Content-Type": "application/json",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders,
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);

  if (!value) {
    throw new Error(`${name} is not configured.`);
  }

  return value;
}

function isAuthorized(request: Request, serviceRoleKey: string) {
  const authorization = request.headers.get("Authorization") || "";
  const cronSecret = Deno.env.get("REMINDER_CRON_SECRET");
  const providedCronSecret = request.headers.get("x-cron-secret");

  return (
    authorization === `Bearer ${serviceRoleKey}` ||
    Boolean(cronSecret && providedCronSecret === cronSecret)
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDueAt(task: TaskRow, timezone = "UTC") {
  const dueDate = new Date(task.due_at);
  const formatOptions: Intl.DateTimeFormatOptions = task.all_day
    ? {
        dateStyle: "medium",
        timeZone: timezone || "UTC",
      }
    : {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: timezone || "UTC",
      };

  return new Intl.DateTimeFormat("en", formatOptions).format(dueDate);
}

async function sendReminderEmail(params: {
  apiKey: string;
  from: string;
  to: string;
  task: TaskRow;
  timezone: string;
}) {
  const dueLabel = formatDueAt(params.task, params.timezone);
  const safeTitle = escapeHtml(params.task.title);
  const safeDescription = escapeHtml(params.task.description || "");
  const subject = `Reminder: ${params.task.title}`;
  const text = `${params.task.title}\nDue: ${dueLabel}\n\n${params.task.description || ""}`;
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#172033">
      <h1 style="font-size:20px;margin:0 0 12px">Task reminder</h1>
      <p style="margin:0 0 8px"><strong>${safeTitle}</strong></p>
      <p style="margin:0 0 12px">Due: ${escapeHtml(dueLabel)}</p>
      ${safeDescription ? `<p style="margin:0;color:#667085">${safeDescription}</p>` : ""}
    </div>
  `;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend failed with ${response.status}: ${body}`);
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return jsonResponse({ ok: true });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!isAuthorized(request, serviceRoleKey)) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  const resendApiKey = requiredEnv("RESEND_API_KEY");
  const fromEmail = Deno.env.get("REMINDER_FROM_EMAIL") ||
    "Smart Task Planner <onboarding@resend.dev>";
  const batchSize = Number(Deno.env.get("REMINDER_BATCH_SIZE") || 25);
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: dueReminders, error: reminderError } = await supabase
    .from("task_reminders")
    .select("id, task_id, user_id, offset_minutes, remind_at")
    .eq("channel", "email")
    .eq("status", "pending")
    .lte("remind_at", new Date().toISOString())
    .order("remind_at", { ascending: true })
    .limit(batchSize);

  if (reminderError) {
    return jsonResponse({ error: reminderError.message }, 500);
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const reminder of (dueReminders || []) as ReminderRow[]) {
    const { data: claimedReminder } = await supabase
      .from("task_reminders")
      .update({ status: "processing" })
      .eq("id", reminder.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (!claimedReminder) {
      skipped += 1;
      continue;
    }

    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select("id, title, description, status, due_at, all_day")
      .eq("id", reminder.task_id)
      .single<TaskRow>();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, timezone")
      .eq("id", reminder.user_id)
      .single<ProfileRow>();

    if (taskError || profileError || !task || !profile?.email) {
      failed += 1;
      await supabase
        .from("task_reminders")
        .update({
          status: "failed",
          failure_reason: taskError?.message || profileError?.message || "Missing profile email.",
        })
        .eq("id", reminder.id);
      continue;
    }

    if (task.status !== "current") {
      skipped += 1;
      await supabase
        .from("task_reminders")
        .update({
          status: "cancelled",
          failure_reason: "Task is no longer active.",
        })
        .eq("id", reminder.id);
      continue;
    }

    try {
      await sendReminderEmail({
        apiKey: resendApiKey,
        from: fromEmail,
        to: profile.email,
        task,
        timezone: profile.timezone || "UTC",
      });

      sent += 1;
      await supabase
        .from("task_reminders")
        .update({
          status: "sent",
          sent_at: new Date().toISOString(),
          failure_reason: null,
        })
        .eq("id", reminder.id);
    } catch (error) {
      failed += 1;
      await supabase
        .from("task_reminders")
        .update({
          status: "failed",
          failure_reason: error instanceof Error ? error.message : "Email send failed.",
        })
        .eq("id", reminder.id);
    }
  }

  return jsonResponse({
    checked: dueReminders?.length || 0,
    sent,
    failed,
    skipped,
  });
});

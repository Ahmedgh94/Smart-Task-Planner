# Smart Task Planner

Smart Task Planner is a calendar-based full-stack task planning application built with React, Vite, Supabase, PostgreSQL, and Resend. It helps users create, organize, filter, and manage personal tasks with priorities, categories, login, data synchronization, and email reminder support.

The app also works as a local MVP using `localStorage` when Supabase environment variables are not configured.

## Features

- Calendar-based task planning interface
- Create, edit, complete, restore, and delete tasks
- Search and filter tasks by text, status, priority, and category
- Task priority and category management
- Browser reminders while the app is open
- Magic Link authentication with Supabase
- PostgreSQL-backed task synchronization
- Row Level Security policies for user-owned data
- Local task import after signing in
- Email reminder architecture using Supabase Edge Functions and Resend

## Tech Stack

- **Frontend:** React, Vite, JavaScript
- **Styling:** CSS
- **Authentication:** Supabase Auth with Magic Link
- **Database:** Supabase PostgreSQL
- **Security:** Supabase Row Level Security
- **Serverless:** Supabase Edge Functions
- **Email:** Resend
- **Local MVP Storage:** localStorage

## Project Structure

```txt
smart-task-planner/
├── src/
│   ├── components/
│   │   ├── Login.jsx
│   │   ├── TaskFilters.jsx
│   │   ├── TaskItem.jsx
│   │   ├── TaskSection.jsx
│   │   └── Taskform.jsx
│   ├── lib/
│   │   ├── dateUtils.js
│   │   ├── supabaseClient.js
│   │   ├── taskModel.js
│   │   └── taskRepository.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── supabase/
│   ├── functions/
│   │   └── send-due-reminders/
│   ├── migrations/
│   └── schedule-reminders.sql
├── .env.example
├── package.json
└── vite.config.js
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/your-username/smart-task-planner.git
cd smart-task-planner
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

The app will run locally using `localStorage` if Supabase is not configured.

## Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Then add your Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

For email reminders, configure these as Supabase Edge Function secrets:

```env
RESEND_API_KEY=your-resend-api-key
REMINDER_FROM_EMAIL=Smart Task Planner <reminders@your-domain.com>
REMINDER_CRON_SECRET=replace-with-a-long-random-secret
```

## Supabase Setup

1. Create a Supabase project.
2. Run the SQL migration from:

```txt
supabase/migrations/20260603000000_initial_full_stack_schema.sql
```

3. Deploy the Edge Function:

```bash
supabase functions deploy send-due-reminders
```

4. Set the required Edge Function secrets:

```bash
supabase secrets set RESEND_API_KEY=your-resend-api-key
supabase secrets set "REMINDER_FROM_EMAIL=Smart Task Planner <reminders@your-domain.com>"
supabase secrets set REMINDER_CRON_SECRET=your-random-secret
```

5. Configure the reminder scheduler using:

```txt
supabase/schedule-reminders.sql
```

The scheduler is designed to call the `send-due-reminders` function every 5 minutes.

## Database Tables

The project includes the following main tables:

- `profiles`: Stores user profile data
- `tasks`: Stores user-owned tasks
- `task_reminders`: Stores reminder records and delivery status

Row Level Security is enabled so each authenticated user can only access their own data.

## Local MVP Mode

If Supabase environment variables are missing, the app still works locally using `localStorage`.

When Supabase is configured and the user signs in, the app can import local MVP tasks into the synced database-backed planner.

## Available Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Future Improvements

- SMS reminders
- Recurring tasks
- Week and day calendar views
- Task sharing
- Project or list-based organization
- Dashboard analytics
- Improved reminder delivery monitoring

## Status

This project is an MVP-to-full-stack implementation. The local planner, authentication flow, database schema, task synchronization layer, and email reminder architecture are implemented. Supabase project configuration and Resend credentials are required for production use.

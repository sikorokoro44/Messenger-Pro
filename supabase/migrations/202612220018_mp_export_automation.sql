-- Messenger Pro Web - export schedules and personal workflow rules
--
-- Additive, repeatable upgrade.

CREATE TABLE IF NOT EXISTS public.mp_export_schedules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL DEFAULT 'weekly',
  format TEXT NOT NULL DEFAULT 'json',
  next_run_at TEXT NOT NULL,
  last_run_at TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_automation_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_kind TEXT NOT NULL DEFAULT 'keyword',
  keyword TEXT NOT NULL DEFAULT '',
  action_kind TEXT NOT NULL DEFAULT 'create_task',
  action_value TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

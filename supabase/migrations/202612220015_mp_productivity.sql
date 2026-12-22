-- Messenger Pro Web - saved messages, reminders, task lists and shared tasks
--
-- Additive, repeatable upgrade.

CREATE TABLE IF NOT EXISTS public.mp_task_lists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_saved_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_saved_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  folder_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT,
  remind_at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS list_id TEXT;
ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS assigned_to TEXT;
ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS shared_with_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS remind_at TEXT;
ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS remind_done INTEGER NOT NULL DEFAULT 0;

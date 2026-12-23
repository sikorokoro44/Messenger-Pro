-- Messenger Pro Web - piece 5h features
BEGIN;

ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS archived INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_status_mutes (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted_user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, muted_user_id)
);

ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';

CREATE TABLE IF NOT EXISTS public.mp_chat_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_media_auto_download (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL,
  network TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, media_kind, network)
);

COMMIT;

-- Messenger Pro Web - notification centre
--
-- Additive, repeatable upgrade: per account notification preferences
-- and per person mutes.


CREATE TABLE IF NOT EXISTS public.mp_notification_prefs (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted_kinds TEXT NOT NULL DEFAULT '',
  sound INTEGER NOT NULL DEFAULT 1,
  vibration INTEGER NOT NULL DEFAULT 1,
  preview TEXT NOT NULL DEFAULT 'full',
  quiet_enabled INTEGER NOT NULL DEFAULT 0,
  quiet_start TEXT NOT NULL DEFAULT '22:00',
  quiet_end TEXT NOT NULL DEFAULT '07:00',
  dnd INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_notification_mutes (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_id)
);


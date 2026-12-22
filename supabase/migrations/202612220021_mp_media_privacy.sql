-- Messenger Pro Web - media library and privacy centre
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS last_seen_visibility TEXT NOT NULL DEFAULT 'contacts';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS profile_photo_visibility TEXT NOT NULL DEFAULT 'contacts';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS about_visibility TEXT NOT NULL DEFAULT 'contacts';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS screenshot_warning INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS default_disappearing_ttl INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_blocked_users (
  id TEXT PRIMARY KEY,
  blocker_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (blocker_id, blocked_id)
);

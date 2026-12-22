-- Messenger Pro Web - accessibility settings and media cache
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS screen_reader INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS keyboard_navigation INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS large_targets INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS background_data INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS photo_compression INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS public.mp_media_cache (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'file',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

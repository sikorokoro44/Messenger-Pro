-- Messenger Pro Web - reply threads, stickers, transcripts and translation
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS translate_incoming INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS translate_target TEXT NOT NULL DEFAULT 'en';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS transcribe_voice INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS public.mp_thread_follows (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_sticker_packs (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_emoji TEXT NOT NULL DEFAULT '🙂',
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_stickers (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL REFERENCES public.mp_sticker_packs(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_sticker_prefs (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  sticker_id TEXT NOT NULL REFERENCES public.mp_stickers(id) ON DELETE CASCADE,
  uses INTEGER NOT NULL DEFAULT 0,
  favourite INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  PRIMARY KEY (user_id, sticker_id)
);

CREATE TABLE IF NOT EXISTS public.mp_voice_transcripts (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL,
  edited_at TEXT,
  PRIMARY KEY (message_id)
);

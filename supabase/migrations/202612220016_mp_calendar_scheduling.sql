-- Messenger Pro Web - calendar events, reminders, invitations and drafts
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_calendar_events ADD COLUMN IF NOT EXISTS ends_at TEXT;
ALTER TABLE public.mp_calendar_events ADD COLUMN IF NOT EXISTS reminder_minutes INTEGER NOT NULL DEFAULT 15;
ALTER TABLE public.mp_calendar_events ADD COLUMN IF NOT EXISTS reminded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_calendar_events ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.mp_event_invites (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.mp_calendar_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'invited',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

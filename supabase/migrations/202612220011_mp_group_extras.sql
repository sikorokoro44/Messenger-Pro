-- Messenger Pro Web - group extras
--
-- Additive, repeatable upgrade: pins, announcements, poll closures,
-- events with attendance, and group notification levels.


CREATE TABLE IF NOT EXISTS public.mp_group_message_pins (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  pinned_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, message_id)
);

CREATE TABLE IF NOT EXISTS public.mp_group_announcements (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_poll_closures (
  message_id TEXT PRIMARY KEY,
  closed_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  closed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_events (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  remind_at TEXT NOT NULL,
  reminded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_event_attendance (
  event_id TEXT NOT NULL REFERENCES public.mp_group_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'going',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_group_notify_settings (
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  level TEXT NOT NULL DEFAULT 'all',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, user_id)
);


CREATE INDEX IF NOT EXISTS mp_idx_group_pins_conversation ON public.mp_group_message_pins(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_group_events_conversation ON public.mp_group_events(conversation_id, starts_at);

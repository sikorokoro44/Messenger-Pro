-- Messenger Pro Web - group calls
--
-- Additive, repeatable upgrade. A group call belongs to a conversation and
-- keeps its own lobby, capacity, screen share settings and participants.

CREATE TABLE IF NOT EXISTS public.mp_group_calls (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  host_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'voice',
  status TEXT NOT NULL DEFAULT 'live',
  capacity INTEGER NOT NULL DEFAULT 32,
  lobby_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  screen_share_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  screen_share_host_only BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS public.mp_call_participants (
  call_id TEXT NOT NULL REFERENCES public.mp_group_calls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'joined',
  role TEXT NOT NULL DEFAULT 'member',
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  hand_raised BOOLEAN NOT NULL DEFAULT FALSE,
  sharing_screen BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (call_id, user_id)
);

CREATE INDEX IF NOT EXISTS mp_idx_group_calls_conversation ON public.mp_group_calls(conversation_id);
CREATE INDEX IF NOT EXISTS mp_idx_call_participants_user ON public.mp_call_participants(user_id);

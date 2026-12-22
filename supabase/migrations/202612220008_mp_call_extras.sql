-- Messenger Pro Web - call extras
--
-- Additive, repeatable upgrade: invite links, scheduled calls,
-- per-user call settings and call abuse reports.


CREATE TABLE IF NOT EXISTS public.mp_call_invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  link_id TEXT,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT,
  call_type TEXT NOT NULL DEFAULT 'video',
  max_uses INTEGER NOT NULL DEFAULT 0,
  used_count INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_call_schedules (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT,
  peer_id TEXT,
  title TEXT NOT NULL DEFAULT 'Call',
  call_type TEXT NOT NULL DEFAULT 'voice',
  starts_at TEXT NOT NULL,
  remind_at TEXT NOT NULL,
  minutes_before INTEGER NOT NULL DEFAULT 10,
  reminded INTEGER NOT NULL DEFAULT 0,
  cancelled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_call_settings (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  notifications INTEGER NOT NULL DEFAULT 1,
  ringtone TEXT NOT NULL DEFAULT 'classic',
  vibration INTEGER NOT NULL DEFAULT 1,
  captions INTEGER NOT NULL DEFAULT 0,
  speaker_boost INTEGER NOT NULL DEFAULT 0,
  low_bandwidth INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_call_reports (
  id TEXT PRIMARY KEY,
  call_id TEXT,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reported_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT 'other',
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);


CREATE INDEX IF NOT EXISTS mp_idx_call_invites_code ON public.mp_call_invites(code);
CREATE INDEX IF NOT EXISTS mp_idx_call_schedules_owner ON public.mp_call_schedules(owner_id, starts_at);
CREATE INDEX IF NOT EXISTS mp_idx_call_reports_status ON public.mp_call_reports(status, created_at);

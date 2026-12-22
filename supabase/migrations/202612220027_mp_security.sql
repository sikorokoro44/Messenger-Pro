-- Messenger Pro Web - app lock hardening, privacy matrix, view once, security log
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_timeout_sec INTEGER NOT NULL DEFAULT 60;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_failed_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_locked_until TEXT;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_last_active TEXT;
ALTER TABLE public.mp_conversations ADD COLUMN IF NOT EXISTS forwarding_locked INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_privacy_lists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_list_members (
  list_id TEXT NOT NULL REFERENCES public.mp_privacy_lists(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (list_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_exceptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'allow',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, kind, target_id)
);

CREATE TABLE IF NOT EXISTS public.mp_security_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  detail TEXT NOT NULL DEFAULT '',
  ip_addr TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_security_incidents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_view_once_opens (
  message_id TEXT PRIMARY KEY REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  opened_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  opened_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_consents (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  granted INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, kind)
);

ALTER TABLE public.mp_privacy_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_privacy_list_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_privacy_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_view_once_opens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_privacy_consents ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.mp_privacy_lists TO service_role;
GRANT ALL ON public.mp_privacy_list_members TO service_role;
GRANT ALL ON public.mp_privacy_exceptions TO service_role;
GRANT ALL ON public.mp_security_events TO service_role;
GRANT ALL ON public.mp_security_incidents TO service_role;
GRANT ALL ON public.mp_view_once_opens TO service_role;
GRANT ALL ON public.mp_privacy_consents TO service_role;

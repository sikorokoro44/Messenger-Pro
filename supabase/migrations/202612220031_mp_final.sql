-- Messenger Pro Web - final features (contacts, presence, integrity, backup, keys, birthdays)
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS profile_background_url TEXT;
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'sent';
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_linked_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  linked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_e2ee_key_rotations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  rotated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_nonces (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  nonce TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, nonce)
);

CREATE TABLE IF NOT EXISTS public.mp_backup_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'media',
  encrypted INTEGER NOT NULL DEFAULT 1,
  count INTEGER NOT NULL DEFAULT 0,
  bytes_total INTEGER NOT NULL DEFAULT 0,
  cursor TEXT,
  created_at TEXT NOT NULL
);

ALTER TABLE public.mp_linked_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_e2ee_key_rotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_message_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_backup_runs ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.mp_linked_accounts TO service_role;
GRANT ALL ON public.mp_e2ee_key_rotations TO service_role;
GRANT ALL ON public.mp_message_nonces TO service_role;
GRANT ALL ON public.mp_backup_runs TO service_role;

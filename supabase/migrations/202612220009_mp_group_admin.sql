-- Messenger Pro Web - group profiles, invitations, members and owners
--
-- Additive, repeatable upgrade.


CREATE TABLE IF NOT EXISTS public.mp_group_profiles (
  conversation_id TEXT PRIMARY KEY REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  photo TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  member_limit INTEGER NOT NULL DEFAULT 1024,
  join_approval INTEGER NOT NULL DEFAULT 0,
  invite_link_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_invites (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  target TEXT NOT NULL DEFAULT 'link',
  target_value TEXT NOT NULL DEFAULT '',
  max_uses INTEGER NOT NULL DEFAULT 0,
  used_count INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_activity (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_transfers (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  from_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);


CREATE INDEX IF NOT EXISTS mp_idx_group_invites_code ON public.mp_group_invites(code);
CREATE INDEX IF NOT EXISTS mp_idx_group_activity_conversation ON public.mp_group_activity(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_group_transfers_conversation ON public.mp_group_transfers(conversation_id);

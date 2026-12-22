-- Messenger Pro Web - communities and channels
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_communities ADD COLUMN IF NOT EXISTS join_approval INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_communities ADD COLUMN IF NOT EXISTS brand_color TEXT NOT NULL DEFAULT '#2563eb';
ALTER TABLE public.mp_communities ADD COLUMN IF NOT EXISTS deleted_at TEXT;
ALTER TABLE public.mp_community_members ADD COLUMN IF NOT EXISTS verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_conversations ADD COLUMN IF NOT EXISTS channel_kind TEXT NOT NULL DEFAULT 'discussion';
ALTER TABLE public.mp_conversations ADD COLUMN IF NOT EXISTS channel_position INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_community_channel_subs (
  channel_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  notify_level TEXT NOT NULL DEFAULT 'all',
  created_at TEXT NOT NULL,
  PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_community_requests (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL REFERENCES public.mp_communities(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE (community_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_community_items (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL REFERENCES public.mp_communities(id) ON DELETE CASCADE,
  channel_id TEXT REFERENCES public.mp_conversations(id) ON DELETE SET NULL,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'post',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_community_reports (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL REFERENCES public.mp_communities(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

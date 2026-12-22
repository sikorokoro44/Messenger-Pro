-- Messenger Pro Web - status updates (stories), first real slice
--
-- Additive, repeatable upgrade. Ensures mp_statuses uses the new status
-- schema (kind, body, media_path, background, font_size, audience,
-- audience_exceptions) and mp_status_views records one view per viewer.

CREATE TABLE IF NOT EXISTS public.mp_statuses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'text',
  body TEXT,
  media_type TEXT NOT NULL DEFAULT 'text',
  content TEXT NOT NULL DEFAULT '',
  media_path TEXT,
  background TEXT NOT NULL DEFAULT '#1e3a8a',
  bg_color TEXT NOT NULL DEFAULT '#1e3a8a',
  font_size TEXT NOT NULL DEFAULT 'md',
  font_style TEXT NOT NULL DEFAULT 'sans',
  location_tag TEXT,
  audience TEXT NOT NULL DEFAULT 'all_contacts',
  audience_exceptions TEXT NOT NULL DEFAULT '[]',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'text';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS body TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS media_path TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS background TEXT NOT NULL DEFAULT '#1e3a8a';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS font_size TEXT NOT NULL DEFAULT 'md';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS audience_exceptions TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS public.mp_status_views (
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  viewer_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reaction TEXT,
  viewed_at TEXT NOT NULL,
  PRIMARY KEY (status_id, viewer_id)
);

CREATE INDEX IF NOT EXISTS mp_idx_statuses_user ON public.mp_statuses(user_id);
CREATE INDEX IF NOT EXISTS mp_idx_statuses_expires ON public.mp_statuses(expires_at);
CREATE INDEX IF NOT EXISTS mp_idx_status_views_status ON public.mp_status_views(status_id);
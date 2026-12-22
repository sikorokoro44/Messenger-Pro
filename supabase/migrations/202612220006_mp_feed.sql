-- Messenger Pro Web - social feed
--
-- Additive, repeatable upgrade. Post kinds, custom audiences, edits,
-- comment replies and edits, bookmarks and post reports.

ALTER TABLE public.mp_social_posts ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'text';
ALTER TABLE public.mp_social_posts ADD COLUMN IF NOT EXISTS audience_list TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.mp_social_posts ADD COLUMN IF NOT EXISTS edited_at TEXT;

ALTER TABLE public.mp_post_comments ADD COLUMN IF NOT EXISTS parent_id TEXT;
ALTER TABLE public.mp_post_comments ADD COLUMN IF NOT EXISTS edited_at TEXT;

CREATE TABLE IF NOT EXISTS public.mp_post_bookmarks (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES public.mp_social_posts(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS public.mp_post_reports (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES public.mp_social_posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS mp_idx_post_bookmarks_post ON public.mp_post_bookmarks(post_id);
CREATE INDEX IF NOT EXISTS mp_idx_post_reports_post ON public.mp_post_reports(post_id);

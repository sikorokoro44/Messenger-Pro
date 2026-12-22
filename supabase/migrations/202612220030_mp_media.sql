-- Messenger Pro Web - media pipeline (images, video, audio, files, transfers)
--
-- Additive, repeatable upgrade.

CREATE TABLE IF NOT EXISTS public.mp_media_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  direction TEXT NOT NULL DEFAULT 'upload',
  filename TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'file',
  bytes_total INTEGER NOT NULL DEFAULT 0,
  bytes_done INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued',
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS download_policy TEXT NOT NULL DEFAULT 'chat';
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS edit_json TEXT;
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS metadata_stripped INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS trim_json TEXT;
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS captions_url TEXT;
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS poster_url TEXT;

ALTER TABLE public.mp_media_jobs ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.mp_media_jobs TO service_role;

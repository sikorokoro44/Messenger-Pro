-- Messenger Pro Web - status text style and music metadata
BEGIN;

ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS font_family TEXT NOT NULL DEFAULT 'sans';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS text_color TEXT NOT NULL DEFAULT '#ffffff';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS bold INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS italic INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS background_color TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS music_title TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS music_artist TEXT;

COMMIT;

-- Messenger Pro Web - chat tools and business tools
--
-- Additive, repeatable upgrade.

CREATE TABLE IF NOT EXISTS public.mp_quick_replies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_business_profiles (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  hours TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_catalogue_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'SZL',
  image_path TEXT NOT NULL DEFAULT '',
  available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_auto_replies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('greeting', 'away')),
  text TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, kind)
);

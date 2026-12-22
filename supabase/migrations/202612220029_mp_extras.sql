-- Messenger Pro Web - extra features 1001-1027 (low data, trading, safety)
--
-- Additive, repeatable upgrade.

CREATE TABLE IF NOT EXISTS public.mp_extras_settings (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  data_mode TEXT NOT NULL DEFAULT 'auto',
  budget_mb INTEGER NOT NULL DEFAULT 0,
  night_start INTEGER NOT NULL DEFAULT 22,
  night_end INTEGER NOT NULL DEFAULT 6,
  sim_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_marketplace_listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'SZL',
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_price_lists (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'SZL',
  items_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_collections (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_cents INTEGER NOT NULL DEFAULT 0,
  meeting_day INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_collection_contributions (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL REFERENCES public.mp_collections(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_safety_checks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  minutes INTEGER NOT NULL DEFAULT 30,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  contact_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_recovery_contacts (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  contact_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_panic_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

ALTER TABLE public.mp_extras_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_collection_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_safety_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_recovery_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_panic_requests ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.mp_extras_settings TO service_role;
GRANT ALL ON public.mp_marketplace_listings TO service_role;
GRANT ALL ON public.mp_price_lists TO service_role;
GRANT ALL ON public.mp_collections TO service_role;
GRANT ALL ON public.mp_collection_contributions TO service_role;
GRANT ALL ON public.mp_safety_checks TO service_role;
GRANT ALL ON public.mp_recovery_contacts TO service_role;
GRANT ALL ON public.mp_panic_requests TO service_role;

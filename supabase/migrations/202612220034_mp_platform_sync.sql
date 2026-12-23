-- Messenger Pro Web - platform sync, diagnostics and crash reports
BEGIN;

CREATE TABLE IF NOT EXISTS public.mp_sync_states (
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  last_sync_at TEXT NOT NULL,
  queue_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, device_id, kind)
);

CREATE TABLE IF NOT EXISTS public.mp_sync_conflicts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_crash_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  message TEXT NOT NULL,
  stack TEXT,
  created_at TEXT NOT NULL
);

COMMIT;

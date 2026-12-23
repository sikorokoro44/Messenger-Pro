-- Messenger Pro Web - end-to-end encryption public device keys
--
-- Additive, repeatable upgrade for existing deployments. Adds:
--   * e2ee_devices: public identity and device keys per user/device,
--   * the mp_e2ee_devices RLS lockdown (service_role only, no browser access).
--
-- Only public keys are stored. Private keys are generated and kept on the
-- device and are never sent to the server. No existing row is deleted.

CREATE TABLE IF NOT EXISTS public.mp_e2ee_devices (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  identity_public_key TEXT NOT NULL,
  device_public_key TEXT NOT NULL,
  algorithm TEXT NOT NULL DEFAULT 'x25519-xchacha20poly1305',
  key_changed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, device_id)
);

CREATE INDEX IF NOT EXISTS mp_idx_e2ee_devices_user ON public.mp_e2ee_devices(user_id);

ALTER TABLE public.mp_e2ee_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mp_e2ee_devices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mp_e2ee_devices TO service_role;

-- Mark messages that store ciphertext only.
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS encrypted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS encryption_version TEXT;

-- Messenger Pro Web - complete Supabase schema for the existing project
--
-- GENERATED FILE - do not edit by hand.
-- Regenerate with: node scripts/build-supabase-bundle.mjs
--
-- This is the single ordered script to paste into the existing Supabase
-- project's SQL editor. It is the same DDL as:
--   supabase/migrations/202612040010_mp_durable_persistence.sql
--   supabase/migrations/202612040012_mp_sms_otp_registration.sql
--   supabase/migrations/202612210001_mp_messenger_essentials.sql
--   supabase/migrations/202612210002_mp_e2ee.sql
--   supabase/migrations/202612040011_mp_durable_rls.sql
--
-- Properties:
--   * One transaction: any failure rolls the whole run back.
--   * Additive and repeatable: IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
--   * No DROP, TRUNCATE, or DELETE of application data.
--   * Does not touch the existing public tables (profiles, messages, ...).
--   * Namespaced tables only: public.mp_*.
--   * RLS is applied last; anon/authenticated are revoked and only service_role
--     is granted access. No permissive policy is created.
--
-- Do NOT run supabase/migrations/202611290001_initial_schema.sql against this
-- project. That legacy migration targets a different schema.

BEGIN;

-- =========================================================================
-- PHASE 1/6 - tables, indexes, and private attachment bucket
-- Source: supabase/migrations/202612040010_mp_durable_persistence.sql
-- =========================================================================

-- Messenger Pro Web - durable application persistence for Supabase PostgreSQL
--
-- Why the "mp_" prefix?
--   The live Supabase project already contains unrelated/public tables
--   (profiles, messages, contacts, calls, ...). The application has always kept
--   its own SQLite schema, so this migration creates a namespaced copy of the
--   exact application schema instead of mutating tables that may belong to
--   another integration. This is additive and non-destructive.
--
-- Type policy:
--   The Node server was written against SQLite. To avoid a risky type rewrite,
--   this schema intentionally keeps TEXT ISO-8601 timestamps, TEXT JSON,
--   TEXT identifiers, and INTEGER 0/1 booleans. PostgreSQL accepts all of these
--   and the server can copy rows without conversion.
--
-- Repeatability:
--   Every statement is IF NOT EXISTS / ADD COLUMN IF NOT EXISTS. The migration
--   never drops, truncates, or deletes data. Applying it more than once is safe.
--
-- Application:
--   Run this file in the Supabase SQL editor (or `supabase db push`) BEFORE
--   enabling durable persistence. Until it is applied the server reports
--   persistence.durable = false in /api/diagnostics/health and keeps running on
--   the ephemeral cache.



CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- Identity, authentication, security and sessions
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.mp_users (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL UNIQUE,
  country_code TEXT NOT NULL DEFAULT '+1',
  username TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  status_text TEXT NOT NULL DEFAULT 'Available',
  presence_status TEXT NOT NULL DEFAULT 'available',
  role TEXT NOT NULL DEFAULT 'user',
  account_status TEXT NOT NULL DEFAULT 'active',
  password_hash TEXT,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  recovery_codes_hash_json TEXT NOT NULL DEFAULT '[]',
  verified INTEGER NOT NULL DEFAULT 0,
  phone_verified INTEGER NOT NULL DEFAULT 0,
  phone_verification_status TEXT NOT NULL DEFAULT 'unverified',
  phone_verification_method TEXT NOT NULL DEFAULT 'none',
  suspended INTEGER NOT NULL DEFAULT 0,
  deletion_requested_at TEXT,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  pin_hash TEXT,
  app_lock_enabled INTEGER NOT NULL DEFAULT 0,
  app_lock_mode TEXT,
  public_key TEXT NOT NULL,
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  presence_expires_at TEXT,
  custom_presence TEXT NOT NULL DEFAULT '',
  presence_alerts_json TEXT NOT NULL DEFAULT '{}',
  timezone TEXT NOT NULL DEFAULT 'Africa/Mbabane',
  consent_json TEXT NOT NULL DEFAULT '{}',
  suspension_reason TEXT,
  supabase_user_id TEXT,
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL,
  last_seen_at TEXT
);

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS supabase_user_id TEXT;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS phone_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS phone_verification_status TEXT NOT NULL DEFAULT 'unverified';
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS phone_verification_method TEXT NOT NULL DEFAULT 'none';
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_mode TEXT;

CREATE INDEX IF NOT EXISTS mp_users_username_lower_idx ON public.mp_users (lower(username));
CREATE INDEX IF NOT EXISTS mp_users_supabase_user_id_idx ON public.mp_users (supabase_user_id);

CREATE TABLE IF NOT EXISTS public.mp_device_approvals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  purpose TEXT NOT NULL,
  approval_code_hash TEXT NOT NULL,
  device_name TEXT NOT NULL,
  device_os TEXT NOT NULL,
  ip_addr TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
ALTER TABLE public.mp_device_approvals ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_auth_challenges (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  challenge TEXT NOT NULL,
  user_id TEXT REFERENCES public.mp_users(id) ON DELETE CASCADE,
  phone_e164 TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_otp_challenges (
  id TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  delivered_via TEXT NOT NULL DEFAULT 'local_preview',
  status TEXT NOT NULL DEFAULT 'pending',
  gateway_message_id TEXT,
  purpose TEXT NOT NULL DEFAULT 'registration',
  resend_available_at TEXT,
  consumed_at TEXT,
  request_ip TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS gateway_message_id TEXT;

CREATE TABLE IF NOT EXISTS public.mp_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  device_name TEXT NOT NULL,
  device_os TEXT NOT NULL,
  ip_addr TEXT NOT NULL,
  trusted INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_auth_audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  phone_e164 TEXT NOT NULL,
  event_type TEXT NOT NULL,
  ip_addr TEXT NOT NULL,
  risk_score INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_webauthn_credentials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  credential_id TEXT NOT NULL UNIQUE,
  public_key_spki TEXT NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0,
  device_label TEXT NOT NULL DEFAULT 'Platform Authenticator',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS public.mp_push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL DEFAULT '',
  auth TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_quarantined_hashes (
  sha256 TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  added_by TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Contacts, communities and conversations
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.mp_contacts (
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  contact_user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  local_alias TEXT,
  notes TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  birthday TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, contact_user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_communities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  banner_url TEXT,
  is_public INTEGER NOT NULL DEFAULT 1,
  join_approval INTEGER NOT NULL DEFAULT 0,
  brand_color TEXT NOT NULL DEFAULT '#2563eb',
  rules TEXT NOT NULL DEFAULT '',
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  deleted_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_community_members (
  community_id TEXT NOT NULL REFERENCES public.mp_communities(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'approved',
  verified INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (community_id, user_id)
);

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

CREATE TABLE IF NOT EXISTS public.mp_conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('direct', 'group', 'channel')),
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  community_id TEXT REFERENCES public.mp_communities(id) ON DELETE CASCADE,
  channel_kind TEXT NOT NULL DEFAULT 'discussion',
  channel_position INTEGER NOT NULL DEFAULT 0,
  disappearing_ttl INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES public.mp_users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_conversation_members (
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  muted INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
  folder TEXT NOT NULL DEFAULT 'All',
  labels_json TEXT NOT NULL DEFAULT '[]',
  chat_priority INTEGER NOT NULL DEFAULT 0,
  wallpaper TEXT NOT NULL DEFAULT '',
  last_read_at TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  cleared_at TEXT,
  deleted_at TEXT,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_attachments (
  id TEXT PRIMARY KEY,
  uploader_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  view_once INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  scan_status TEXT NOT NULL DEFAULT 'clean',
  scan_engine TEXT NOT NULL DEFAULT 'builtin_magic_xss_sha256',
  created_at TEXT NOT NULL
);
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS scan_status TEXT NOT NULL DEFAULT 'clean';
ALTER TABLE public.mp_attachments ADD COLUMN IF NOT EXISTS scan_engine TEXT NOT NULL DEFAULT 'builtin_magic_xss_sha256';

CREATE TABLE IF NOT EXISTS public.mp_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  body TEXT NOT NULL DEFAULT '',
  msg_type TEXT NOT NULL DEFAULT 'text',
  reply_to_id TEXT,
  forwarded_from_id TEXT,
  attachment_id TEXT REFERENCES public.mp_attachments(id) ON DELETE SET NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  edited_at TEXT,
  edit_history_json TEXT NOT NULL DEFAULT '[]',
  deleted_for_everyone INTEGER NOT NULL DEFAULT 0,
  scheduled_for TEXT,
  expires_at TEXT,
  view_once INTEGER NOT NULL DEFAULT 0,
  view_once_opened_at TEXT,
  encrypted INTEGER NOT NULL DEFAULT 0,
  encryption_version TEXT,
  created_at TEXT NOT NULL
);
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS view_once_opened_at TEXT;
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS encrypted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS encryption_version TEXT;

CREATE TABLE IF NOT EXISTS public.mp_message_reactions (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS public.mp_message_receipts (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('sent', 'delivered', 'read')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_message_stars (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_starred INTEGER DEFAULT 1,
  folder TEXT NOT NULL DEFAULT 'Saved',
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, message_id)
);

CREATE TABLE IF NOT EXISTS public.mp_message_hides (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, message_id)
);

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

CREATE TABLE IF NOT EXISTS public.mp_calls (
  id TEXT PRIMARY KEY,
  conversation_id TEXT REFERENCES public.mp_conversations(id) ON DELETE SET NULL,
  caller_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  peer_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')),
  kind TEXT NOT NULL DEFAULT 'voice',
  status TEXT NOT NULL CHECK (status IN ('ringing', 'connected', 'ended', 'missed', 'rejected')),
  duration_sec INTEGER NOT NULL DEFAULT 0,
  failure_reason TEXT,
  held BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS public.mp_call_links (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Instant Call Room',
  call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')) DEFAULT 'video',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_voice_rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  host_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  capacity INTEGER NOT NULL DEFAULT 6,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_voice_room_participants (
  room_id TEXT NOT NULL REFERENCES public.mp_voice_rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  muted INTEGER NOT NULL DEFAULT 0,
  hand_raised INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (room_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Status, social and productivity data
-- ---------------------------------------------------------------------------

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
  audience_list TEXT NOT NULL DEFAULT '[]',
  allow_download BOOLEAN NOT NULL DEFAULT TRUE,
  caption TEXT,
  sticker_placement TEXT NOT NULL DEFAULT '{}',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_status_views (
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  viewer_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reaction TEXT,
  viewed_at TEXT NOT NULL,
  PRIMARY KEY (status_id, viewer_id)
);

CREATE TABLE IF NOT EXISTS public.mp_status_reactions (
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (status_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_status_reports (
  id TEXT PRIMARY KEY,
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_social_posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  media_url TEXT,
  kind TEXT NOT NULL DEFAULT 'text',
  privacy TEXT NOT NULL DEFAULT 'public',
  audience_list TEXT NOT NULL DEFAULT '[]',
  hashtags_json TEXT NOT NULL DEFAULT '[]',
  edited_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_post_reactions (
  post_id TEXT NOT NULL REFERENCES public.mp_social_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL DEFAULT 'like',
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_post_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES public.mp_social_posts(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  parent_id TEXT,
  body TEXT NOT NULL,
  edited_at TEXT,
  created_at TEXT NOT NULL
);



CREATE TABLE IF NOT EXISTS public.mp_group_calls (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  host_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'voice',
  status TEXT NOT NULL DEFAULT 'live',
  capacity INTEGER NOT NULL DEFAULT 32,
  lobby_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  screen_share_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  screen_share_host_only BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS public.mp_call_participants (
  call_id TEXT NOT NULL REFERENCES public.mp_group_calls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'joined',
  role TEXT NOT NULL DEFAULT 'member',
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  hand_raised BOOLEAN NOT NULL DEFAULT FALSE,
  sharing_screen BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (call_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_call_invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  link_id TEXT,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT,
  call_type TEXT NOT NULL DEFAULT 'video',
  max_uses INTEGER NOT NULL DEFAULT 0,
  used_count INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_call_schedules (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT,
  peer_id TEXT,
  title TEXT NOT NULL DEFAULT 'Call',
  call_type TEXT NOT NULL DEFAULT 'voice',
  starts_at TEXT NOT NULL,
  remind_at TEXT NOT NULL,
  minutes_before INTEGER NOT NULL DEFAULT 10,
  reminded INTEGER NOT NULL DEFAULT 0,
  cancelled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);





CREATE TABLE IF NOT EXISTS public.mp_group_permission_overrides (
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  allow_csv TEXT NOT NULL DEFAULT '',
  deny_csv TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, user_id)
);



CREATE TABLE IF NOT EXISTS public.mp_group_message_pins (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  pinned_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, message_id)
);

CREATE TABLE IF NOT EXISTS public.mp_group_announcements (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_poll_closures (
  message_id TEXT PRIMARY KEY,
  closed_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  closed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_events (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  remind_at TEXT NOT NULL,
  reminded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_group_event_attendance (
  event_id TEXT NOT NULL REFERENCES public.mp_group_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'going',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_group_notify_settings (
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  level TEXT NOT NULL DEFAULT 'all',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, user_id)
);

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

CREATE TABLE IF NOT EXISTS public.mp_call_settings (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  notifications INTEGER NOT NULL DEFAULT 1,
  ringtone TEXT NOT NULL DEFAULT 'classic',
  vibration INTEGER NOT NULL DEFAULT 1,
  captions INTEGER NOT NULL DEFAULT 0,
  speaker_boost INTEGER NOT NULL DEFAULT 0,
  low_bandwidth INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_call_reports (
  id TEXT PRIMARY KEY,
  call_id TEXT,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reported_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT 'other',
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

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

CREATE TABLE IF NOT EXISTS public.mp_user_follows (
  follower_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'approved',
  created_at TEXT NOT NULL,
  PRIMARY KEY (follower_id, following_id)
);

CREATE TABLE IF NOT EXISTS public.mp_tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source_message_id TEXT,
  due_at TEXT,
  completed INTEGER NOT NULL DEFAULT 0,
  list_id TEXT,
  assigned_to TEXT,
  shared_with_json TEXT NOT NULL DEFAULT '[]',
  remind_at TEXT,
  remind_done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_task_lists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_saved_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_saved_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  folder_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT,
  remind_at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_calendar_events (
  id TEXT PRIMARY KEY,
  conversation_id TEXT REFERENCES public.mp_conversations(id) ON DELETE SET NULL,
  creator_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  meeting_link TEXT NOT NULL,
  reminder_minutes INTEGER NOT NULL DEFAULT 15,
  reminded INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_event_invites (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.mp_calendar_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'invited',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_notification_prefs (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted_kinds TEXT NOT NULL DEFAULT '',
  sound INTEGER NOT NULL DEFAULT 1,
  vibration INTEGER NOT NULL DEFAULT 1,
  preview TEXT NOT NULL DEFAULT 'full',
  priority_json TEXT NOT NULL DEFAULT '{}',
  quiet_enabled INTEGER NOT NULL DEFAULT 0,
  quiet_start TEXT NOT NULL DEFAULT '22:00',
  quiet_end TEXT NOT NULL DEFAULT '07:00',
  dnd INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_notification_mutes (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_id)
);

CREATE TABLE IF NOT EXISTS public.mp_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_target TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_user_settings (
  user_id TEXT PRIMARY KEY REFERENCES public.mp_users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light',
  accent_color TEXT NOT NULL DEFAULT '#2563eb',
  font_size TEXT NOT NULL DEFAULT 'md',
  density TEXT NOT NULL DEFAULT 'comfortable',
  language TEXT NOT NULL DEFAULT 'en',
  rtl_enabled INTEGER NOT NULL DEFAULT 0,
  high_contrast INTEGER NOT NULL DEFAULT 0,
  reduced_motion INTEGER NOT NULL DEFAULT 0,
  low_data_mode INTEGER NOT NULL DEFAULT 0,
  auto_download TEXT NOT NULL DEFAULT 'wifi',
  chat_wallpaper TEXT NOT NULL DEFAULT 'default',
  font_style TEXT NOT NULL DEFAULT 'sans',
  custom_theme_json TEXT NOT NULL DEFAULT '{}',
  screen_reader INTEGER NOT NULL DEFAULT 0,
  keyboard_navigation INTEGER NOT NULL DEFAULT 0,
  large_targets INTEGER NOT NULL DEFAULT 0,
  background_data INTEGER NOT NULL DEFAULT 1,
  photo_compression INTEGER NOT NULL DEFAULT 1,
  last_seen_visibility TEXT NOT NULL DEFAULT 'contacts',
  profile_photo_visibility TEXT NOT NULL DEFAULT 'contacts',
  about_visibility TEXT NOT NULL DEFAULT 'contacts',
  screenshot_warning INTEGER NOT NULL DEFAULT 1,
  default_disappearing_ttl INTEGER NOT NULL DEFAULT 0,
  translate_incoming INTEGER NOT NULL DEFAULT 0,
  translate_target TEXT NOT NULL DEFAULT 'en',
  transcribe_voice INTEGER NOT NULL DEFAULT 1,
  contacts_permission_granted INTEGER NOT NULL DEFAULT 0,
  privacy_json TEXT NOT NULL,
  notifications_json TEXT NOT NULL,
  search_history_json TEXT NOT NULL DEFAULT '[]',
  backup_schedule_json TEXT NOT NULL DEFAULT '{}'
);
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS chat_wallpaper TEXT NOT NULL DEFAULT 'default';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS contacts_permission_granted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS backup_schedule_json TEXT NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS public.mp_backups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  encrypted_hash TEXT NOT NULL,
  item_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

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

CREATE TABLE IF NOT EXISTS public.mp_thread_follows (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_sticker_packs (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_emoji TEXT NOT NULL DEFAULT '🙂',
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_stickers (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL REFERENCES public.mp_sticker_packs(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_sticker_prefs (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  sticker_id TEXT NOT NULL REFERENCES public.mp_stickers(id) ON DELETE CASCADE,
  uses INTEGER NOT NULL DEFAULT 0,
  favourite INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  PRIMARY KEY (user_id, sticker_id)
);

CREATE TABLE IF NOT EXISTS public.mp_voice_transcripts (
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL,
  edited_at TEXT,
  PRIMARY KEY (message_id)
);

CREATE TABLE IF NOT EXISTS public.mp_blocked_users (
  id TEXT PRIMARY KEY,
  blocker_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS public.mp_media_cache (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'file',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_export_schedules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL DEFAULT 'weekly',
  format TEXT NOT NULL DEFAULT 'json',
  next_run_at TEXT NOT NULL,
  last_run_at TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_automation_rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_kind TEXT NOT NULL DEFAULT 'keyword',
  keyword TEXT NOT NULL DEFAULT '',
  action_kind TEXT NOT NULL DEFAULT 'create_task',
  action_value TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_abuse_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_platform_announcements (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Indexes mirroring the SQLite indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS mp_idx_messages_conv_created ON public.mp_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_message_hides_user ON public.mp_message_hides(user_id);
CREATE INDEX IF NOT EXISTS mp_idx_e2ee_devices_user ON public.mp_e2ee_devices(user_id);
CREATE INDEX IF NOT EXISTS mp_idx_otp_phone ON public.mp_otp_challenges(phone_e164, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_otp_phone_purpose_status ON public.mp_otp_challenges(phone_e164, purpose, status, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_auth_challenges_expiry ON public.mp_auth_challenges(purpose, expires_at);
CREATE INDEX IF NOT EXISTS mp_idx_notif_user ON public.mp_notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_device_approvals_user ON public.mp_device_approvals(user_id, status, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_webauthn_user ON public.mp_webauthn_credentials(user_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_push_user ON public.mp_push_subscriptions(user_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_sessions_user_active ON public.mp_sessions(user_id, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS mp_idx_contacts_owner ON public.mp_contacts(owner_id);
CREATE INDEX IF NOT EXISTS mp_idx_conversation_members_user ON public.mp_conversation_members(user_id);
CREATE INDEX IF NOT EXISTS mp_idx_community_members_user ON public.mp_community_members(user_id);
CREATE INDEX IF NOT EXISTS mp_idx_tasks_user ON public.mp_tasks(user_id, created_at);
CREATE INDEX IF NOT EXISTS mp_idx_notes_user ON public.mp_notes(user_id, updated_at);

-- Attachment bytes live in a private Supabase Storage bucket so they survive
-- Render Free restarts. Only the server-side service role can access it; no
-- anon/authenticated storage policies are created. The guard keeps this
-- migration usable on a plain PostgreSQL instance that has no Storage schema.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
    BEGIN
      INSERT INTO storage.buckets (id, name, public, file_size_limit)
      VALUES ('mp-attachments', 'mp-attachments', FALSE, 15728640)
      ON CONFLICT (id) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not create the mp-attachments storage bucket automatically: %. Create it manually as a private bucket.', SQLERRM;
    END;
  END IF;
END
$$;

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_timeout_sec INTEGER NOT NULL DEFAULT 60;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_failed_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_locked_until TEXT;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_last_active TEXT;
ALTER TABLE public.mp_conversations ADD COLUMN IF NOT EXISTS forwarding_locked INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_privacy_lists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_list_members (
  list_id TEXT NOT NULL REFERENCES public.mp_privacy_lists(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (list_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_exceptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'allow',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, kind, target_id)
);

CREATE TABLE IF NOT EXISTS public.mp_security_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  detail TEXT NOT NULL DEFAULT '',
  ip_addr TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_security_incidents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_view_once_opens (
  message_id TEXT PRIMARY KEY REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  opened_by TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  opened_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_privacy_consents (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  granted INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, kind)
);


ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_background_at TEXT;

CREATE TABLE IF NOT EXISTS public.mp_attachment_audits (
  id TEXT PRIMARY KEY,
  attachment_id TEXT NOT NULL REFERENCES public.mp_attachments(id) ON DELETE CASCADE,
  ip_addr TEXT,
  via TEXT NOT NULL DEFAULT 'link',
  created_at TEXT NOT NULL
);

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

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS profile_background_url TEXT;
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'sent';
ALTER TABLE public.mp_messages ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_linked_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  linked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_e2ee_key_rotations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  rotated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_message_nonces (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  nonce TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, nonce)
);

CREATE TABLE IF NOT EXISTS public.mp_backup_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'media',
  encrypted INTEGER NOT NULL DEFAULT 1,
  count INTEGER NOT NULL DEFAULT 0,
  bytes_total INTEGER NOT NULL DEFAULT 0,
  cursor TEXT,
  created_at TEXT NOT NULL
);



-- Piece 5h additions
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS archived INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.mp_status_mutes (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  muted_user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, muted_user_id)
);

ALTER TABLE public.mp_tasks ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';

CREATE TABLE IF NOT EXISTS public.mp_chat_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_media_auto_download (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL,
  network TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, media_kind, network)
);


-- Piece 5k additions
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS font_family TEXT NOT NULL DEFAULT 'sans';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS text_color TEXT NOT NULL DEFAULT '#ffffff';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS bold INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS italic INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS background_color TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS music_title TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS music_artist TEXT;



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

CREATE TABLE IF NOT EXISTS public.mp_spam_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mp_backup_recovery_phrases (
  user_id TEXT PRIMARY KEY,
  phrase_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- =========================================================================
-- PHASE 2/6 - additive SMS OTP columns and index
-- Source: supabase/migrations/202612040012_mp_sms_otp_registration.sql
-- =========================================================================

-- Additive OTP registration fields for deployments that already applied
-- 202612040010_mp_durable_persistence.sql. Safe to re-run; no data is removed
-- and no existing challenge code hash is rewritten.
--
-- Codes are stored only as keyed HMAC hashes. RLS remains enabled and browser
-- roles have no access to this table (see 202612040011_mp_durable_rls.sql).

ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS gateway_message_id TEXT;
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'registration';
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS resend_available_at TEXT;
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS consumed_at TEXT;
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS request_ip TEXT NOT NULL DEFAULT '';
ALTER TABLE public.mp_otp_challenges ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS mp_idx_otp_phone_purpose_status
  ON public.mp_otp_challenges(phone_e164, purpose, status, created_at);

-- =========================================================================
-- PHASE 3/6 - everyday messenger columns, message hides and new-table RLS
-- Source: supabase/migrations/202612210001_mp_messenger_essentials.sql
-- =========================================================================

-- Messenger Pro Web - everyday messenger features
--
-- Additive, repeatable upgrade for existing deployments that already applied
-- 202612040010_mp_durable_persistence.sql. Adds:
--   * users.last_seen_at (presence),
--   * conversation_members.cleared_at and deleted_at (per-user clear/delete),
--   * message_stars.is_starred (star and pin can be toggled independently),
--   * message_hides (per-user delete for me),
--   * the mp_message_hides RLS lockdown (service_role only, no browser access).
--
-- No existing row is deleted and no column is dropped.


ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS last_seen_at TEXT;
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS cleared_at TEXT;
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS deleted_at TEXT;
ALTER TABLE public.mp_message_stars ADD COLUMN IF NOT EXISTS is_starred INTEGER DEFAULT 1;
UPDATE public.mp_message_stars SET is_starred = 1 WHERE is_starred IS NULL;

CREATE TABLE IF NOT EXISTS public.mp_message_hides (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, message_id)
);

CREATE INDEX IF NOT EXISTS mp_idx_message_hides_user ON public.mp_message_hides(user_id);

ALTER TABLE public.mp_message_hides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mp_message_hides FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mp_message_hides TO service_role;

-- =========================================================================
-- PHASE 4/6 - E2EE public device keys and new-table RLS
-- Source: supabase/migrations/202612210002_mp_e2ee.sql
-- =========================================================================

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

-- =========================================================================
-- PHASE 5/6 - status updates (stories) schema
-- Source: supabase/migrations/202612220001_mp_status_updates.sql
-- =========================================================================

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

-- =========================================================================
-- PHASE 5b/6 - status updates part 2 schema
-- Source: supabase/migrations/202612220003_mp_status_updates_part2.sql
-- =========================================================================

-- Messenger Pro Web - status updates (stories), part 2
--
-- Additive, repeatable upgrade. Adds custom audience list, save permission,
-- caption and placement columns to mp_statuses, plus reaction and report tables.

ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS audience_list TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS allow_download BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS caption TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS sticker_placement TEXT NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS public.mp_status_reactions (
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (status_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_status_reports (
  id TEXT PRIMARY KEY,
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS mp_idx_status_reactions_status ON public.mp_status_reactions(status_id);
CREATE INDEX IF NOT EXISTS mp_idx_status_reports_status ON public.mp_status_reports(status_id);

-- =========================================================================
-- PHASE 6/6 - enable RLS and grant only service_role
-- Source: supabase/migrations/202612040011_mp_durable_rls.sql
-- =========================================================================

-- Messenger Pro Web - RLS lockdown for durable persistence tables
--
-- The Node server connects with the Supabase service-role key and therefore
-- bypasses RLS on the server side. Browser/anon clients must never read these
-- tables directly. This migration:
--   1. enables row level security on every mp_* table,
--   2. revokes all privileges from the anon/authenticated PostgREST roles,
--   3. grants CRUD only to service_role,
--   4. intentionally defines no permissive policies for anon/authenticated.
--
-- "No policy" under RLS means deny. This is stricter (and safer) than trying to
-- map the application's custom HMAC sessions onto Supabase auth.uid(), because
-- the application's user ids are opaque text ids (usr_*), not Supabase UUIDs.
--
-- Repeatable: safe to run multiple times.



DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'mp_users',
    'mp_device_approvals',
    'mp_auth_challenges',
    'mp_otp_challenges',
    'mp_sessions',
    'mp_auth_audit_logs',
    'mp_webauthn_credentials',
    'mp_push_subscriptions',
    'mp_quarantined_hashes',
    'mp_contacts',
    'mp_communities',
    'mp_community_channel_subs',
    'mp_community_requests',
    'mp_community_items',
    'mp_linked_accounts',
    'mp_e2ee_key_rotations',
    'mp_message_nonces',
    'mp_backup_runs',
    'mp_media_jobs',
    'mp_extras_settings',
    'mp_media_auto_download',
    'mp_marketplace_listings',
    'mp_price_lists',
    'mp_collections',
    'mp_collection_contributions',
    'mp_safety_checks',
    'mp_recovery_contacts',
    'mp_panic_requests',
    'mp_attachment_audits',
    'mp_privacy_lists',
    'mp_privacy_list_members',
    'mp_privacy_exceptions',
    'mp_security_events',
    'mp_security_incidents',
    'mp_view_once_opens',
    'mp_privacy_consents',
    'mp_community_reports',
    'mp_community_members',
    'mp_conversations',
    'mp_conversation_members',
    'mp_attachments',
    'mp_messages',
    'mp_message_reactions',
    'mp_message_receipts',
    'mp_message_stars',
    'mp_message_hides',
    'mp_e2ee_devices',
    'mp_calls',
    'mp_call_links',
    'mp_voice_rooms',
    'mp_voice_room_participants',
    'mp_statuses',
    'mp_status_views',
    'mp_status_reactions',
    'mp_status_reports',
    'mp_status_mutes',
    'mp_social_posts',
    'mp_post_reactions',
    'mp_post_comments',
    'mp_group_permission_overrides',
    'mp_notification_prefs',
    'mp_notification_mutes',
    'mp_group_message_pins',
    'mp_group_announcements',
    'mp_poll_closures',
    'mp_group_events',
    'mp_group_event_attendance',
    'mp_group_notify_settings',
    'mp_group_profiles',
    'mp_group_invites',
    'mp_group_activity',
    'mp_group_transfers',
    'mp_call_invites',
    'mp_call_schedules',
    'mp_call_settings',
    'mp_call_reports',
    'mp_group_calls',
    'mp_call_participants',
    'mp_post_bookmarks',
    'mp_post_reports',
    'mp_user_follows',
    'mp_tasks',
    'mp_task_lists',
    'mp_saved_folders',
    'mp_chat_folders',
    'mp_saved_messages',
    'mp_message_reminders',
    'mp_notes',
    'mp_calendar_events',
    'mp_event_invites',
    'mp_message_drafts',
    'mp_notifications',
    'mp_user_settings',
    'mp_backups',
    'mp_export_schedules',
    'mp_media_cache',
    'mp_blocked_users',
    'mp_thread_follows',
    'mp_quick_replies',
    'mp_business_profiles',
    'mp_catalogue_items',
    'mp_auto_replies',
    'mp_sticker_packs',
    'mp_stickers',
    'mp_sticker_prefs',
    'mp_voice_transcripts',
    'mp_automation_rules',
    'mp_abuse_reports',
    'mp_platform_announcements',
    'mp_sync_states',
    'mp_sync_conflicts',
    'mp_crash_reports',
    'mp_spam_reports',
    'mp_backup_recovery_phrases'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', t);
  END LOOP;
END
$$;

COMMIT;

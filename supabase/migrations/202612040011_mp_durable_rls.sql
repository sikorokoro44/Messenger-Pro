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

BEGIN;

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

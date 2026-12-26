import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const configuredDataDir = process.env.DATA_DIR?.trim();
export const DATA_DIR = configuredDataDir
  ? path.resolve(configuredDataDir)
  : path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const db = new Database(path.join(DATA_DIR, 'messenger.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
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
      timezone TEXT NOT NULL DEFAULT 'Africa/Mbabane',
      consent_json TEXT NOT NULL DEFAULT '{}',
      suspension_reason TEXT,
      created_at TEXT NOT NULL,
      last_login_at TEXT NOT NULL,
      last_seen_at TEXT
    );

    CREATE TABLE IF NOT EXISTS device_approvals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      phone_e164 TEXT NOT NULL,
      purpose TEXT NOT NULL,
      approval_code_hash TEXT NOT NULL,
      device_name TEXT NOT NULL,
      device_os TEXT NOT NULL,
      ip_addr TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_challenges (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL,
      challenge TEXT NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      phone_e164 TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      expires_at TEXT NOT NULL,
      consumed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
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

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      refresh_token_hash TEXT NOT NULL UNIQUE,
      device_name TEXT NOT NULL,
      device_os TEXT NOT NULL,
      ip_addr TEXT NOT NULL,
      trusted INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      phone_e164 TEXT NOT NULL,
      event_type TEXT NOT NULL,
      ip_addr TEXT NOT NULL,
      risk_score INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contacts (
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contact_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS communities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      banner_url TEXT,
      is_public INTEGER NOT NULL DEFAULT 1,
      join_approval INTEGER NOT NULL DEFAULT 0,
      brand_color TEXT NOT NULL DEFAULT '#2563eb',
      rules TEXT NOT NULL DEFAULT '',
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      deleted_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS community_members (
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      status TEXT NOT NULL DEFAULT 'approved',
      verified INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (community_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_channel_subs (
      channel_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      notify_level TEXT NOT NULL DEFAULT 'all',
      created_at TEXT NOT NULL,
      PRIMARY KEY (channel_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_requests (
      id TEXT PRIMARY KEY,
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT,
      UNIQUE (community_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_items (
      id TEXT PRIMARY KEY,
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      channel_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'post',
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS linked_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      handle TEXT NOT NULL DEFAULT '',
      linked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS e2ee_key_rotations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      rotated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS message_nonces (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      nonce TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (conversation_id, nonce)
    );

    CREATE TABLE IF NOT EXISTS backup_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'media',
      encrypted INTEGER NOT NULL DEFAULT 1,
      count INTEGER NOT NULL DEFAULT 0,
      bytes_total INTEGER NOT NULL DEFAULT 0,
      cursor TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_jobs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS extras_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data_mode TEXT NOT NULL DEFAULT 'auto',
      budget_mb INTEGER NOT NULL DEFAULT 0,
      night_start INTEGER NOT NULL DEFAULT 22,
      night_end INTEGER NOT NULL DEFAULT 6,
      sim_id TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_auto_download (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_kind TEXT NOT NULL,
      network TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (user_id, media_kind, network)
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'SZL',
      photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS price_lists (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'SZL',
      items_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      target_cents INTEGER NOT NULL DEFAULT 0,
      meeting_day INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_contributions (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS safety_checks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      minutes INTEGER NOT NULL DEFAULT 30,
      due_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting',
      contact_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recovery_contacts (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      contact_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS panic_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachment_audits (
      id TEXT PRIMARY KEY,
      attachment_id TEXT NOT NULL REFERENCES attachments(id) ON DELETE CASCADE,
      ip_addr TEXT,
      via TEXT NOT NULL DEFAULT 'link',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS privacy_lists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS privacy_list_members (
      list_id TEXT NOT NULL REFERENCES privacy_lists(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (list_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS privacy_exceptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      target_id TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'allow',
      created_at TEXT NOT NULL,
      UNIQUE (user_id, kind, target_id)
    );

    CREATE TABLE IF NOT EXISTS security_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      detail TEXT NOT NULL DEFAULT '',
      ip_addr TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS security_incidents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS view_once_opens (
      message_id TEXT PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
      opened_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opened_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS privacy_consents (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      granted INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, kind)
    );

    CREATE TABLE IF NOT EXISTS community_reports (
      id TEXT PRIMARY KEY,
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('direct', 'group', 'channel')),
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      community_id TEXT REFERENCES communities(id) ON DELETE CASCADE,
      disappearing_ttl INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversation_members (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      uploader_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      storage_path TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      view_once INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL DEFAULT '',
      msg_type TEXT NOT NULL DEFAULT 'text',
      reply_to_id TEXT,
      forwarded_from_id TEXT,
      attachment_id TEXT REFERENCES attachments(id) ON DELETE SET NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      edited_at TEXT,
      edit_history_json TEXT NOT NULL DEFAULT '[]',
      deleted_for_everyone INTEGER NOT NULL DEFAULT 0,
      scheduled_for TEXT,
      expires_at TEXT,
      view_once INTEGER NOT NULL DEFAULT 0,
      encrypted INTEGER NOT NULL DEFAULT 0,
      encryption_version TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS spam_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS backup_recovery_phrases (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      phrase_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS message_reactions (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (message_id, user_id, emoji)
    );

    CREATE TABLE IF NOT EXISTS message_receipts (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('sent', 'delivered', 'read')),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (message_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS message_stars (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_starred INTEGER DEFAULT 1,
      folder TEXT NOT NULL DEFAULT 'Saved',
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, message_id)
    );

    CREATE TABLE IF NOT EXISTS message_hides (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, message_id)
    );

    CREATE TABLE IF NOT EXISTS e2ee_devices (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      identity_public_key TEXT NOT NULL,
      device_public_key TEXT NOT NULL,
      algorithm TEXT NOT NULL DEFAULT 'x25519-xchacha20poly1305',
      key_changed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, device_id)
    );

    CREATE TABLE IF NOT EXISTS calls (
      id TEXT PRIMARY KEY,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
      caller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      peer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')),
      kind TEXT NOT NULL DEFAULT 'voice',
      status TEXT NOT NULL CHECK (status IN ('ringing', 'connected', 'ended', 'missed', 'rejected')),
      duration_sec INTEGER NOT NULL DEFAULT 0,
      failure_reason TEXT,
      held INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL,
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS statuses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
      allow_download INTEGER NOT NULL DEFAULT 1,
      caption TEXT,
      sticker_placement TEXT NOT NULL DEFAULT '{}',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      font_family TEXT NOT NULL DEFAULT 'sans',
      text_color TEXT NOT NULL DEFAULT '#ffffff',
      bold INTEGER NOT NULL DEFAULT 0,
      italic INTEGER NOT NULL DEFAULT 0,
      background_color TEXT,
      music_title TEXT,
      music_artist TEXT
    );

    CREATE TABLE IF NOT EXISTS status_views (
      status_id TEXT NOT NULL REFERENCES statuses(id) ON DELETE CASCADE,
      viewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reaction TEXT,
      viewed_at TEXT NOT NULL,
      PRIMARY KEY (status_id, viewer_id)
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS status_reactions (
      status_id TEXT NOT NULL REFERENCES statuses(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (status_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS status_reports (
      id TEXT PRIMARY KEY,
      status_id TEXT NOT NULL REFERENCES statuses(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS status_mutes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      muted_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, muted_user_id)
    );
  `);


  const statusCols = db.prepare(`PRAGMA table_info(statuses)`).all() as Array<{ name: string }>;
  const statusSet = new Set(statusCols.map((c) => c.name));
  const statusAdditions: Array<[string, string]> = [
    ['kind', "TEXT NOT NULL DEFAULT 'text'"],
    ['body', 'TEXT'],
    ['media_path', 'TEXT'],
    ['background', "TEXT NOT NULL DEFAULT '#1e3a8a'"],
    ['font_size', "TEXT NOT NULL DEFAULT 'md'"],
    ['audience_exceptions', "TEXT NOT NULL DEFAULT '[]'"],
    ['audience_list', "TEXT NOT NULL DEFAULT '[]'"],
    ['allow_download', 'INTEGER NOT NULL DEFAULT 1'],
    ['caption', 'TEXT'],
    ['sticker_placement', "TEXT NOT NULL DEFAULT '{}'"],
    ['archived', 'INTEGER NOT NULL DEFAULT 0'],
    ['font_family', "TEXT NOT NULL DEFAULT 'sans'"],
    ['text_color', "TEXT NOT NULL DEFAULT '#ffffff'"],
    ['bold', 'INTEGER NOT NULL DEFAULT 0'],
    ['italic', 'INTEGER NOT NULL DEFAULT 0'],
    ['background_color', 'TEXT'],
    ['music_title', 'TEXT'],
    ['music_artist', 'TEXT'],
  ];
  for (const [column, definition] of statusAdditions) {
    if (!statusSet.has(column)) {
      db.exec(`ALTER TABLE statuses ADD COLUMN ${column} ${definition};`);
    }
  }

  const callCols = db.prepare(`PRAGMA table_info(calls)`).all() as Array<{ name: string }>;
  const callSet = new Set(callCols.map((c) => c.name));
  if (!callSet.has('kind')) {
    db.exec(`ALTER TABLE calls ADD COLUMN kind TEXT NOT NULL DEFAULT 'voice';`);
  }
  if (!callSet.has('failure_reason')) {
    db.exec(`ALTER TABLE calls ADD COLUMN failure_reason TEXT;`);
  }
  if (!callSet.has('held')) {
    db.exec(`ALTER TABLE calls ADD COLUMN held INTEGER NOT NULL DEFAULT 0;`);
  }
  const postCols = db.prepare(`PRAGMA table_info(social_posts)`).all() as Array<{ name: string }>;
  const postSet = new Set(postCols.map((c) => c.name));
  if (postSet.size > 0) {
    if (!postSet.has('kind')) db.exec(`ALTER TABLE social_posts ADD COLUMN kind TEXT NOT NULL DEFAULT 'text';`);
    if (!postSet.has('audience_list')) db.exec(`ALTER TABLE social_posts ADD COLUMN audience_list TEXT NOT NULL DEFAULT '[]';`);
    if (!postSet.has('edited_at')) db.exec(`ALTER TABLE social_posts ADD COLUMN edited_at TEXT;`);
  }
  const commentCols = db.prepare(`PRAGMA table_info(post_comments)`).all() as Array<{ name: string }>;
  const commentSet = new Set(commentCols.map((c) => c.name));
  if (commentSet.size > 0) {
    if (!commentSet.has('parent_id')) db.exec(`ALTER TABLE post_comments ADD COLUMN parent_id TEXT;`);
    if (!commentSet.has('edited_at')) db.exec(`ALTER TABLE post_comments ADD COLUMN edited_at TEXT;`);
  }
  const taskCols = db.prepare(`PRAGMA table_info(tasks)`).all() as Array<{ name: string }>;
  const taskColumnSet = new Set(taskCols.map((c) => c.name));
  if (taskColumnSet.size > 0) {
    if (!taskColumnSet.has('list_id')) db.exec(`ALTER TABLE tasks ADD COLUMN list_id TEXT;`);
    if (!taskColumnSet.has('assigned_to')) db.exec(`ALTER TABLE tasks ADD COLUMN assigned_to TEXT;`);
    if (!taskColumnSet.has('shared_with_json')) db.exec(`ALTER TABLE tasks ADD COLUMN shared_with_json TEXT NOT NULL DEFAULT '[]';`);
    if (!taskColumnSet.has('remind_at')) db.exec(`ALTER TABLE tasks ADD COLUMN remind_at TEXT;`);
    if (!taskColumnSet.has('remind_done')) db.exec(`ALTER TABLE tasks ADD COLUMN remind_done INTEGER NOT NULL DEFAULT 0;`);
    if (!taskColumnSet.has('priority')) db.exec(`ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal';`);
  }
  const eventCols = db.prepare(`PRAGMA table_info(calendar_events)`).all() as Array<{ name: string }>;
  const eventSet = new Set(eventCols.map((c) => c.name));
  if (eventSet.size > 0) {
    if (!eventSet.has('ends_at')) db.exec(`ALTER TABLE calendar_events ADD COLUMN ends_at TEXT;`);
    if (!eventSet.has('reminder_minutes')) db.exec(`ALTER TABLE calendar_events ADD COLUMN reminder_minutes INTEGER NOT NULL DEFAULT 15;`);
    if (!eventSet.has('reminded')) db.exec(`ALTER TABLE calendar_events ADD COLUMN reminded INTEGER NOT NULL DEFAULT 0;`);
    if (!eventSet.has('notes')) db.exec(`ALTER TABLE calendar_events ADD COLUMN notes TEXT NOT NULL DEFAULT '';`);
  }
  const memberCols = db.prepare(`PRAGMA table_info(conversation_members)`).all() as Array<{ name: string }>;
  const memberSet = new Set(memberCols.map((c) => c.name));
  if (memberSet.size > 0) {
    if (!memberSet.has('labels_json')) db.exec(`ALTER TABLE conversation_members ADD COLUMN labels_json TEXT NOT NULL DEFAULT '[]';`);
    if (!memberSet.has('chat_priority')) db.exec(`ALTER TABLE conversation_members ADD COLUMN chat_priority INTEGER NOT NULL DEFAULT 0;`);
    if (!memberSet.has('wallpaper')) db.exec(`ALTER TABLE conversation_members ADD COLUMN wallpaper TEXT NOT NULL DEFAULT '';`);
  }
  const settingCols = db.prepare(`PRAGMA table_info(user_settings)`).all() as Array<{ name: string }>;
  const settingSet = new Set(settingCols.map((c) => c.name));
  if (settingSet.size > 0) {
    if (!settingSet.has('font_style')) db.exec(`ALTER TABLE user_settings ADD COLUMN font_style TEXT NOT NULL DEFAULT 'sans';`);
    if (!settingSet.has('custom_theme_json')) db.exec(`ALTER TABLE user_settings ADD COLUMN custom_theme_json TEXT NOT NULL DEFAULT '{}';`);
    if (!settingSet.has('screen_reader')) db.exec(`ALTER TABLE user_settings ADD COLUMN screen_reader INTEGER NOT NULL DEFAULT 0;`);
    if (!settingSet.has('keyboard_navigation')) db.exec(`ALTER TABLE user_settings ADD COLUMN keyboard_navigation INTEGER NOT NULL DEFAULT 0;`);
    if (!settingSet.has('large_targets')) db.exec(`ALTER TABLE user_settings ADD COLUMN large_targets INTEGER NOT NULL DEFAULT 0;`);
    if (!settingSet.has('background_data')) db.exec(`ALTER TABLE user_settings ADD COLUMN background_data INTEGER NOT NULL DEFAULT 1;`);
    if (!settingSet.has('photo_compression')) db.exec(`ALTER TABLE user_settings ADD COLUMN photo_compression INTEGER NOT NULL DEFAULT 1;`);
    if (!settingSet.has('last_seen_visibility')) db.exec(`ALTER TABLE user_settings ADD COLUMN last_seen_visibility TEXT NOT NULL DEFAULT 'contacts';`);
    if (!settingSet.has('profile_photo_visibility')) db.exec(`ALTER TABLE user_settings ADD COLUMN profile_photo_visibility TEXT NOT NULL DEFAULT 'contacts';`);
    if (!settingSet.has('about_visibility')) db.exec(`ALTER TABLE user_settings ADD COLUMN about_visibility TEXT NOT NULL DEFAULT 'contacts';`);
    if (!settingSet.has('screenshot_warning')) db.exec(`ALTER TABLE user_settings ADD COLUMN screenshot_warning INTEGER NOT NULL DEFAULT 1;`);
    if (!settingSet.has('default_disappearing_ttl')) db.exec(`ALTER TABLE user_settings ADD COLUMN default_disappearing_ttl INTEGER NOT NULL DEFAULT 0;`);
    if (!settingSet.has('translate_incoming')) db.exec(`ALTER TABLE user_settings ADD COLUMN translate_incoming INTEGER NOT NULL DEFAULT 0;`);
    if (!settingSet.has('translate_target')) db.exec(`ALTER TABLE user_settings ADD COLUMN translate_target TEXT NOT NULL DEFAULT 'en';`);
    if (!settingSet.has('transcribe_voice')) db.exec(`ALTER TABLE user_settings ADD COLUMN transcribe_voice INTEGER NOT NULL DEFAULT 1;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS social_posts (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      media_url TEXT,
      kind TEXT NOT NULL DEFAULT 'text',
      privacy TEXT NOT NULL DEFAULT 'public',
      audience_list TEXT NOT NULL DEFAULT '[]',
      hashtags_json TEXT NOT NULL DEFAULT '[]',
      edited_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_reactions (
      post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reaction TEXT NOT NULL DEFAULT 'like',
      created_at TEXT NOT NULL,
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id TEXT,
      body TEXT NOT NULL,
      edited_at TEXT,
      created_at TEXT NOT NULL
    );



    CREATE TABLE IF NOT EXISTS group_permission_overrides (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      allow_csv TEXT NOT NULL DEFAULT '',
      deny_csv TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (conversation_id, user_id)
    );


    CREATE TABLE IF NOT EXISTS group_message_pins (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL,
      pinned_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (conversation_id, message_id)
    );

    CREATE TABLE IF NOT EXISTS group_announcements (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS poll_closures (
      message_id TEXT PRIMARY KEY,
      closed_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      closed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_events (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      remind_at TEXT NOT NULL,
      reminded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_event_attendance (
      event_id TEXT NOT NULL REFERENCES group_events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      state TEXT NOT NULL DEFAULT 'going',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_notify_settings (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      level TEXT NOT NULL DEFAULT 'all',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (conversation_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_profiles (
      conversation_id TEXT PRIMARY KEY REFERENCES conversations(id) ON DELETE CASCADE,
      photo TEXT NOT NULL DEFAULT '',
      cover TEXT NOT NULL DEFAULT '',
      rules TEXT NOT NULL DEFAULT '',
      member_limit INTEGER NOT NULL DEFAULT 1024,
      join_approval INTEGER NOT NULL DEFAULT 0,
      invite_link_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_invites (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      code TEXT NOT NULL UNIQUE,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target TEXT NOT NULL DEFAULT 'link',
      target_value TEXT NOT NULL DEFAULT '',
      max_uses INTEGER NOT NULL DEFAULT 0,
      used_count INTEGER NOT NULL DEFAULT 0,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_activity (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_transfers (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_calls (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'voice',
      status TEXT NOT NULL DEFAULT 'live',
      capacity INTEGER NOT NULL DEFAULT 32,
      lobby_enabled INTEGER NOT NULL DEFAULT 1,
      screen_share_allowed INTEGER NOT NULL DEFAULT 1,
      screen_share_host_only INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL,
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS call_participants (
      call_id TEXT NOT NULL REFERENCES group_calls(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      state TEXT NOT NULL DEFAULT 'joined',
      role TEXT NOT NULL DEFAULT 'member',
      muted INTEGER NOT NULL DEFAULT 0,
      hand_raised INTEGER NOT NULL DEFAULT 0,
      sharing_screen INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (call_id, user_id)
    );


    CREATE TABLE IF NOT EXISTS call_invites (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      link_id TEXT,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      conversation_id TEXT,
      call_type TEXT NOT NULL DEFAULT 'video',
      max_uses INTEGER NOT NULL DEFAULT 0,
      used_count INTEGER NOT NULL DEFAULT 0,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS call_schedules (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS call_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      notifications INTEGER NOT NULL DEFAULT 1,
      ringtone TEXT NOT NULL DEFAULT 'classic',
      vibration INTEGER NOT NULL DEFAULT 1,
      captions INTEGER NOT NULL DEFAULT 0,
      speaker_boost INTEGER NOT NULL DEFAULT 0,
      low_bandwidth INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS call_reports (
      id TEXT PRIMARY KEY,
      call_id TEXT,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reported_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT 'other',
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, post_id)
    );

    CREATE TABLE IF NOT EXISTS post_reports (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS momo_payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
      peer_user_id TEXT,
      kind TEXT NOT NULL DEFAULT 'request',
      phone_e164 TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'SZL',
      reason TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'awaiting_payment',
      provider_ref TEXT,
      provider_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_lists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_folders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_folders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_id TEXT NOT NULL,
      folder_id TEXT,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS message_reminders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_id TEXT,
      remind_at TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS event_invites (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'invited',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS message_drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      conversation_id TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );


    CREATE TABLE IF NOT EXISTS notification_prefs (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE TABLE IF NOT EXISTS notification_mutes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, target_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_target TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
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
      privacy_json TEXT NOT NULL,
      notifications_json TEXT NOT NULL,
      search_history_json TEXT NOT NULL DEFAULT '[]',
      backup_schedule_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS backups (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      encrypted_hash TEXT NOT NULL,
      item_count INTEGER NOT NULL DEFAULT 0,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quick_replies (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      description TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      hours TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS catalogue_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      price_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'SZL',
      image_path TEXT NOT NULL DEFAULT '',
      available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auto_replies (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('greeting', 'away')),
      text TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE (user_id, kind)
    );

    CREATE TABLE IF NOT EXISTS thread_follows (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      muted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      PRIMARY KEY (message_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS sticker_packs (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      cover_emoji TEXT NOT NULL DEFAULT '🙂',
      is_public INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stickers (
      id TEXT PRIMARY KEY,
      pack_id TEXT NOT NULL REFERENCES sticker_packs(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      file_path TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sticker_prefs (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sticker_id TEXT NOT NULL REFERENCES stickers(id) ON DELETE CASCADE,
      uses INTEGER NOT NULL DEFAULT 0,
      favourite INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      PRIMARY KEY (user_id, sticker_id)
    );

    CREATE TABLE IF NOT EXISTS voice_transcripts (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL,
      edited_at TEXT,
      PRIMARY KEY (message_id)
    );

    CREATE TABLE IF NOT EXISTS blocked_users (
      id TEXT PRIMARY KEY,
      blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE (blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS media_cache (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'file',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      path TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS export_schedules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      frequency TEXT NOT NULL DEFAULT 'weekly',
      format TEXT NOT NULL DEFAULT 'json',
      next_run_at TEXT NOT NULL,
      last_run_at TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_rules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      trigger_kind TEXT NOT NULL DEFAULT 'keyword',
      keyword TEXT NOT NULL DEFAULT '',
      action_kind TEXT NOT NULL DEFAULT 'create_task',
      action_value TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS abuse_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_announcements (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS call_links (
      id TEXT PRIMARY KEY,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'Instant Call Room',
      call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')) DEFAULT 'video',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voice_rooms (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      capacity INTEGER NOT NULL DEFAULT 6,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voice_room_participants (
      room_id TEXT NOT NULL REFERENCES voice_rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL DEFAULT '',
      muted INTEGER NOT NULL DEFAULT 0,
      hand_raised INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (room_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS webauthn_credentials (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      credential_id TEXT NOT NULL UNIQUE,
      public_key_spki TEXT NOT NULL,
      sign_count INTEGER NOT NULL DEFAULT 0,
      device_label TEXT NOT NULL DEFAULT 'Platform Authenticator',
      created_at TEXT NOT NULL,
      last_used_at TEXT
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL DEFAULT '',
      auth TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quarantined_hashes (
      sha256 TEXT PRIMARY KEY,
      reason TEXT NOT NULL,
      added_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_states (
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      last_sync_at TEXT NOT NULL,
      queue_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, device_id, kind)
    );

    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crash_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      message TEXT NOT NULL,
      stack TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_message_hides_user ON message_hides(user_id);
    CREATE INDEX IF NOT EXISTS idx_e2ee_devices_user ON e2ee_devices(user_id);
    CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_challenges(phone_e164, created_at);
    CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose_status ON otp_challenges(phone_e164, purpose, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_auth_challenges_expiry ON auth_challenges(purpose, expires_at);
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_device_approvals_user ON device_approvals(user_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_webauthn_user ON webauthn_credentials(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id, created_at);
  `);

  const otpCols = db.prepare(`PRAGMA table_info(otp_challenges)`).all() as Array<{ name: string }>;
  const otpColumnSet = new Set(otpCols.map((c) => c.name));
  const otpAdditions: Array<[string, string]> = [
    ['gateway_message_id', 'TEXT'],
    ['purpose', "TEXT NOT NULL DEFAULT 'registration'"],
    ['resend_available_at', 'TEXT'],
    ['consumed_at', 'TEXT'],
    ['request_ip', "TEXT NOT NULL DEFAULT ''"],
    ['display_name', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [column, definition] of otpAdditions) {
    if (!otpColumnSet.has(column)) {
      db.exec(`ALTER TABLE otp_challenges ADD COLUMN ${column} ${definition};`);
    }
  }

  const msgCols = db.prepare(`PRAGMA table_info(messages)`).all() as Array<{ name: string }>;
  if (!msgCols.some((c) => c.name === 'view_once_opened_at')) {
    db.exec(`ALTER TABLE messages ADD COLUMN view_once_opened_at TEXT;`);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  const colSet = new Set(userCols.map((c) => c.name));
  if (!colSet.has('account_status')) {
    db.exec(`ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';`);
  }
  if (!colSet.has('password_hash')) {
    db.exec(`ALTER TABLE users ADD COLUMN password_hash TEXT;`);
  }
  if (!colSet.has('failed_login_attempts')) {
    db.exec(`ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!colSet.has('locked_until')) {
    db.exec(`ALTER TABLE users ADD COLUMN locked_until TEXT;`);
  }
  if (!colSet.has('recovery_codes_hash_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN recovery_codes_hash_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!colSet.has('supabase_user_id')) {
    db.exec(`ALTER TABLE users ADD COLUMN supabase_user_id TEXT;`);
  }
  if (!colSet.has('phone_verified')) {
    db.exec(`ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!colSet.has('phone_verification_status')) {
    db.exec(`ALTER TABLE users ADD COLUMN phone_verification_status TEXT NOT NULL DEFAULT 'unverified';`);
  }
  if (!colSet.has('phone_verification_method')) {
    db.exec(`ALTER TABLE users ADD COLUMN phone_verification_method TEXT NOT NULL DEFAULT 'none';`);
  }
  if (!colSet.has('app_lock_enabled')) {
    db.exec(`ALTER TABLE users ADD COLUMN app_lock_enabled INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!colSet.has('presence_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN presence_expires_at TEXT;`);
  }
  if (!colSet.has('custom_presence')) {
    db.exec(`ALTER TABLE users ADD COLUMN custom_presence TEXT NOT NULL DEFAULT '';`);
  }
  if (!colSet.has('presence_alerts_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN presence_alerts_json TEXT NOT NULL DEFAULT '{}';`);
  }
  if (!colSet.has('timezone')) {
    db.exec(`ALTER TABLE users ADD COLUMN timezone TEXT NOT NULL DEFAULT 'Africa/Mbabane';`);
  }
  if (!colSet.has('consent_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN consent_json TEXT NOT NULL DEFAULT '{}';`);
  }
  if (!colSet.has('suspension_reason')) {
    db.exec(`ALTER TABLE users ADD COLUMN suspension_reason TEXT;`);
  }
  if (!colSet.has('app_lock_mode')) {
    db.exec(`ALTER TABLE users ADD COLUMN app_lock_mode TEXT;`);
  }
  for (const [name, sql] of [
    ['app_lock_timeout_sec', 'ALTER TABLE users ADD COLUMN app_lock_timeout_sec INTEGER NOT NULL DEFAULT 60;'],
    ['app_lock_failed_attempts', 'ALTER TABLE users ADD COLUMN app_lock_failed_attempts INTEGER NOT NULL DEFAULT 0;'],
    ['app_lock_locked_until', 'ALTER TABLE users ADD COLUMN app_lock_locked_until TEXT;'],
    ['app_lock_last_active', 'ALTER TABLE users ADD COLUMN app_lock_last_active TEXT;'],
    ['app_lock_background_at', 'ALTER TABLE users ADD COLUMN app_lock_background_at TEXT;'],
  ] as Array<[string, string]>) {
    if (!colSet.has(name)) db.exec(sql);
  }
  if (!colSet.has('profile_background_url')) {
    db.exec(`ALTER TABLE users ADD COLUMN profile_background_url TEXT;`);
  }
  if (!colSet.has('last_seen_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN last_seen_at TEXT;`);
  }

  const cmCols = db.prepare(`PRAGMA table_info(conversation_members)`).all() as Array<{ name: string }>;
  const cmSet = new Set(cmCols.map((c) => c.name));
  if (!cmSet.has('cleared_at')) {
    db.exec(`ALTER TABLE conversation_members ADD COLUMN cleared_at TEXT;`);
  }
  if (!cmSet.has('deleted_at')) {
    db.exec(`ALTER TABLE conversation_members ADD COLUMN deleted_at TEXT;`);
  }

  const starCols = db.prepare(`PRAGMA table_info(message_stars)`).all() as Array<{ name: string }>;
  if (!starCols.some((c) => c.name === 'is_starred')) {
    db.exec(`ALTER TABLE message_stars ADD COLUMN is_starred INTEGER DEFAULT 1;`);
  }

  const convCols = db.prepare(`PRAGMA table_info(conversations)`).all() as Array<{ name: string }>;
  const convSet = new Set(convCols.map((col) => col.name));
  if (!convSet.has('channel_kind')) {
    db.exec(`ALTER TABLE conversations ADD COLUMN channel_kind TEXT NOT NULL DEFAULT 'discussion';`);
  }
  if (!convSet.has('channel_position')) {
    db.exec(`ALTER TABLE conversations ADD COLUMN channel_position INTEGER NOT NULL DEFAULT 0;`);
  }
  {
  const attCols = db.prepare(`PRAGMA table_info(attachments)`).all() as Array<{ name: string }>;
  const attSet = new Set(attCols.map((col) => col.name));
  const msgCols2 = db.prepare(`PRAGMA table_info(messages)`).all() as Array<{ name: string }>;
  const msgSet2 = new Set(msgCols2.map((col) => col.name));
  if (!msgSet2.has('delivery_status')) db.exec(`ALTER TABLE messages ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'sent';`);
  if (!msgSet2.has('retry_count')) db.exec(`ALTER TABLE messages ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0;`);
  if (!msgSet2.has('encrypted')) db.exec(`ALTER TABLE messages ADD COLUMN encrypted INTEGER NOT NULL DEFAULT 0;`);
  if (!msgSet2.has('encryption_version')) db.exec(`ALTER TABLE messages ADD COLUMN encryption_version TEXT;`);
  for (const [name, sql] of [
    ['download_policy', "ALTER TABLE attachments ADD COLUMN download_policy TEXT NOT NULL DEFAULT 'chat';"],
    ['edit_json', 'ALTER TABLE attachments ADD COLUMN edit_json TEXT;'],
    ['metadata_stripped', 'ALTER TABLE attachments ADD COLUMN metadata_stripped INTEGER NOT NULL DEFAULT 0;'],
    ['trim_json', 'ALTER TABLE attachments ADD COLUMN trim_json TEXT;'],
    ['captions_url', 'ALTER TABLE attachments ADD COLUMN captions_url TEXT;'],
    ['poster_url', 'ALTER TABLE attachments ADD COLUMN poster_url TEXT;'],
  ] as Array<[string, string]>) {
    if (!attSet.has(name)) db.exec(sql);
  }
  }
  if (!convSet.has('forwarding_locked')) {
    db.exec(`ALTER TABLE conversations ADD COLUMN forwarding_locked INTEGER NOT NULL DEFAULT 0;`);
  }
  const communityCols = db.prepare(`PRAGMA table_info(communities)`).all() as Array<{ name: string }>;
  const communitySet = new Set(communityCols.map((col) => col.name));
  if (!communitySet.has('join_approval')) {
    db.exec(`ALTER TABLE communities ADD COLUMN join_approval INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!communitySet.has('brand_color')) {
    db.exec(`ALTER TABLE communities ADD COLUMN brand_color TEXT NOT NULL DEFAULT '#2563eb';`);
  }
  if (!communitySet.has('deleted_at')) {
    db.exec(`ALTER TABLE communities ADD COLUMN deleted_at TEXT;`);
  }
  const communityMemberCols = db.prepare(`PRAGMA table_info(community_members)`).all() as Array<{ name: string }>;
  if (!new Set(communityMemberCols.map((col) => col.name)).has('verified')) {
    db.exec(`ALTER TABLE community_members ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;`);
  }
  const contactCols = db.prepare(`PRAGMA table_info(contacts)`).all() as Array<{ name: string }>;
  const contactSet = new Set(contactCols.map((col) => col.name));
  if (!contactSet.has('birthday')) {
    db.exec(`ALTER TABLE contacts ADD COLUMN birthday TEXT;`);
  }
  if (!contactSet.has('sort_order')) {
    db.exec(`ALTER TABLE contacts ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;`);
  }
  const attCols = db.prepare(`PRAGMA table_info(attachments)`).all() as Array<{ name: string }>;
  const attSet = new Set(attCols.map((c) => c.name));
  if (!attSet.has('scan_status')) {
    db.exec(`ALTER TABLE attachments ADD COLUMN scan_status TEXT NOT NULL DEFAULT 'clean';`);
  }
  if (!attSet.has('scan_engine')) {
    db.exec(`ALTER TABLE attachments ADD COLUMN scan_engine TEXT NOT NULL DEFAULT 'builtin_magic_xss_sha256';`);
  }

  const setCols = db.prepare(`PRAGMA table_info(user_settings)`).all() as Array<{ name: string }>;
  const setColSet = new Set(setCols.map((c) => c.name));
  if (!setColSet.has('chat_wallpaper')) {
    db.exec(`ALTER TABLE user_settings ADD COLUMN chat_wallpaper TEXT NOT NULL DEFAULT 'default';`);
  }
  if (!setColSet.has('contacts_permission_granted')) {
    db.exec(`ALTER TABLE user_settings ADD COLUMN contacts_permission_granted INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!setColSet.has('backup_schedule_json')) {
    db.exec(`ALTER TABLE user_settings ADD COLUMN backup_schedule_json TEXT NOT NULL DEFAULT '{}';`);
  }

  const aprvCols = db.prepare(`PRAGMA table_info(device_approvals)`).all() as Array<{ name: string }>;
  if (!aprvCols.some((c) => c.name === 'attempt_count')) {
    db.exec(`ALTER TABLE device_approvals ADD COLUMN attempt_count INTEGER NOT NULL DEFAULT 0;`);
  }

  ensureSeededDemoPasswords();
}

function ensureSeededDemoPasswords(): void {
  const demoSeededIds = ['usr_elena_01', 'usr_marcus_02', 'usr_priya_03'];
  for (const uid of demoSeededIds) {
    const row = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(uid) as
      | { id: string; password_hash: string | null }
      | undefined;
    if (row && !row.password_hash) {
      const salt = crypto.randomBytes(16).toString('hex');
      const derived = crypto.scryptSync('MessengerPro#2026', salt, 64).toString('hex');
      db.prepare('UPDATE users SET password_hash = ?, account_status = ? WHERE id = ?').run(`${salt}:${derived}`, 'active', uid);
    }
  }
}

export function seedIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const now = new Date().toISOString();
  const minAgo = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
  const futureHrs = (hrs: number) => new Date(Date.now() + hrs * 3_600_000).toISOString();

  const defaultPrivacy = JSON.stringify({
    last_seen: 'contacts',
    online_status: 'everyone',
    profile_photo: 'everyone',
    bio: 'everyone',
    read_receipts: true,
    typing_indicators: true,
    group_invites: 'contacts',
    phone_visibility: 'contacts',
    discoverable_by_phone: 'everyone',
    discoverable_by_contacts_match: true,
  });
  const defaultNotifs = JSON.stringify({
    sound: true,
    vibration: true,
    preview_text: true,
    quiet_hours: false,
  });

  const insertUser = db.prepare(`
    INSERT INTO users (id, phone_e164, country_code, username, display_name, bio, avatar_url, status_text, presence_status, role, verified, public_key, onboarding_completed, created_at, last_login_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const insertSettings = db.prepare(`
    INSERT INTO user_settings (user_id, privacy_json, notifications_json) VALUES (?, ?, ?)
  `);

  const u1 = 'usr_elena_01';
  const u2 = 'usr_marcus_02';
  const u3 = 'usr_priya_03';

  insertUser.run(
    u1, '+14155550101', '+1', 'elena_vance', 'Elena Vance',
    'Staff Product Architect · End-to-End Communications',
    '/src/assets/images/avatar_user_elena_1795976810245.jpg',
    'Reviewing Phase 7 encryption specs', 'available', 'admin', 1,
    'pub_ed25519_elena_88a41c2e', minAgo(180), minAgo(2)
  );
  insertSettings.run(u1, defaultPrivacy, defaultNotifs);

  insertUser.run(
    u2, '+14155550102', '+1', 'marcus_chen', 'Marcus Chen',
    'Distributed Systems & Realtime Infrastructure',
    '/src/assets/images/avatar_user_marcus_1795976810701.jpg',
    'Testing WebSocket sync & WebRTC signaling', 'available', 'moderator', 1,
    'pub_ed25519_marcus_49d10b7a', minAgo(170), minAgo(4)
  );
  insertSettings.run(u2, defaultPrivacy, defaultNotifs);

  insertUser.run(
    u3, '+447700900103', '+44', 'priya_patel', 'Priya Patel',
    'Security Researcher · Zero-Trust & Mobile Cryptography',
    '/src/assets/images/avatar_user_priya_1795976810388.jpg',
    'Auditing RLS policies & TOTP verification', 'busy', 'user', 1,
    'pub_ed25519_priya_71f33e90', minAgo(160), minAgo(12)
  );
  insertSettings.run(u3, defaultPrivacy, defaultNotifs);

  // Contacts
  const insertContact = db.prepare(`
    INSERT INTO contacts (owner_id, contact_user_id, local_alias, notes, category, is_favorite, is_pinned, is_blocked, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);
  insertContact.run(u1, u2, null, 'Lead backend & WebSocket architect', 'Engineering', 1, 1, minAgo(120));
  insertContact.run(u1, u3, null, 'Security audit lead (London TZ)', 'Security', 1, 0, minAgo(110));
  insertContact.run(u2, u1, null, 'Product architecture lead', 'Engineering', 1, 1, minAgo(120));
  insertContact.run(u2, u3, null, 'Security review contact', 'Security', 0, 0, minAgo(100));
  insertContact.run(u3, u1, null, 'Messenger Pro admin', 'Engineering', 1, 0, minAgo(110));

  // Communities
  const commId = 'comm_architecture_01';
  db.prepare(`
    INSERT INTO communities (id, name, description, banner_url, is_public, rules, owner_id, created_at)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?)
  `).run(
    commId,
    'Messenger Pro Guild',
    'Official engineering, security, and product design community for Messenger Pro builders.',
    '/src/assets/images/community_banner_design_1795976812375.jpg',
    '1. Verify safety numbers before sharing sensitive logs.\n2. Keep release channels focused on verified builds.\n3. Respect quiet hours across global timezones.',
    u1,
    minAgo(140)
  );
  db.prepare(`INSERT INTO community_members (community_id, user_id, role, status, joined_at) VALUES (?, ?, ?, 'approved', ?)`).run(commId, u1, 'owner', minAgo(140));
  db.prepare(`INSERT INTO community_members (community_id, user_id, role, status, joined_at) VALUES (?, ?, ?, 'approved', ?)`).run(commId, u2, 'admin', minAgo(135));
  db.prepare(`INSERT INTO community_members (community_id, user_id, role, status, joined_at) VALUES (?, ?, ?, 'approved', ?)`).run(commId, u3, 'member', minAgo(130));

  // Conversations: 1 direct (Elena <-> Marcus), 1 direct (Elena <-> Priya), 1 group, 2 community channels
  const convDirect1 = 'conv_elena_marcus';
  const convDirect2 = 'conv_elena_priya';
  const convGroup1 = 'conv_release_squad';
  const convChanAnnounce = 'conv_comm_announcements';
  const convChanGeneral = 'conv_comm_engineering';

  const insertConv = db.prepare(`
    INSERT INTO conversations (id, type, title, description, avatar_url, community_id, disappearing_ttl, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertMember = db.prepare(`
    INSERT INTO conversation_members (conversation_id, user_id, role, muted, archived, pinned, folder, last_read_at, joined_at)
    VALUES (?, ?, ?, 0, 0, ?, ?, ?, ?)
  `);

  insertConv.run(convDirect1, 'direct', '', '', null, null, 0, u1, minAgo(100));
  insertMember.run(convDirect1, u1, 'member', 1, 'Work', minAgo(5), minAgo(100));
  insertMember.run(convDirect1, u2, 'member', 1, 'Work', minAgo(10), minAgo(100));

  insertConv.run(convDirect2, 'direct', '', '', null, null, 86400, u1, minAgo(90));
  insertMember.run(convDirect2, u1, 'member', 0, 'Security', minAgo(20), minAgo(90));
  insertMember.run(convDirect2, u3, 'member', 0, 'Security', minAgo(15), minAgo(90));

  insertConv.run(convGroup1, 'group', 'Core Release Squad', 'Coordinating v1.0 web & Android ARM64 release checks', null, null, 0, u1, minAgo(85));
  insertMember.run(convGroup1, u1, 'owner', 1, 'Work', minAgo(12), minAgo(85));
  insertMember.run(convGroup1, u2, 'admin', 0, 'Work', minAgo(12), minAgo(85));
  insertMember.run(convGroup1, u3, 'moderator', 0, 'Work', minAgo(12), minAgo(85));

  insertConv.run(convChanAnnounce, 'channel', 'Announcements', 'Read-only platform release notes and security advisories', null, commId, 0, u1, minAgo(140));
  insertMember.run(convChanAnnounce, u1, 'owner', 0, 'Communities', minAgo(30), minAgo(140));
  insertMember.run(convChanAnnounce, u2, 'admin', 0, 'Communities', minAgo(30), minAgo(140));
  insertMember.run(convChanAnnounce, u3, 'member', 0, 'Communities', minAgo(30), minAgo(140));

  insertConv.run(convChanGeneral, 'channel', 'Realtime & Crypto', 'Technical discussions on WebSocket sync, WebRTC & safety numbers', null, commId, 0, u1, minAgo(138));
  insertMember.run(convChanGeneral, u1, 'owner', 0, 'Communities', minAgo(25), minAgo(138));
  insertMember.run(convChanGeneral, u2, 'admin', 0, 'Communities', minAgo(25), minAgo(138));
  insertMember.run(convChanGeneral, u3, 'member', 0, 'Communities', minAgo(25), minAgo(138));

  // Messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, reply_to_id, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertReceipt = db.prepare(`
    INSERT INTO message_receipts (message_id, user_id, status, updated_at) VALUES (?, ?, ?, ?)
  `);

  const m1 = 'msg_01';
  insertMsg.run(m1, convDirect1, u2, 'Hey Elena, **WebSocket delta sync** and phone OTP verification are live on the backend.', 'text', null, '{}', minAgo(28));
  insertReceipt.run(m1, u1, 'read', minAgo(25));

  const m2 = 'msg_02';
  insertMsg.run(m2, convDirect1, u1, 'Great work! Did you verify the `safety_number` fingerprint check and read receipts?', 'text', m1, '{}', minAgo(22));
  insertReceipt.run(m2, u2, 'read', minAgo(19));

  const m3 = 'msg_03';
  insertMsg.run(m3, convDirect1, u2, 'Confirmed. Every direct thread derives a symmetric 30-digit safety number and logs delivery state in SQLite.', 'text', null, '{}', minAgo(14));
  insertReceipt.run(m3, u1, 'delivered', minAgo(14));

  const m4 = 'msg_04';
  insertMsg.run(m4, convDirect2, u3, 'FYI I enabled 24h disappearing messages on this thread while reviewing the TOTP recovery codes.', 'text', null, '{}', minAgo(45));
  insertReceipt.run(m4, u1, 'read', minAgo(40));

  const m5 = 'msg_05';
  insertMsg.run(m5, convGroup1, u1, 'Which release checklist item should we verify next?', 'poll', null, JSON.stringify({
    poll: {
      question: 'Priority verification focus for today?',
      closed: false,
      options: [
        { id: 'opt1', label: 'Two-user real-time message delivery', votes: [u1, u2] },
        { id: 'opt2', label: 'File upload & signed download URLs', votes: [u3] },
        { id: 'opt3', label: 'TOTP 2FA & session revocation', votes: [] },
      ],
    },
  }), minAgo(35));

  const m6 = 'msg_06';
  insertMsg.run(m6, convChanAnnounce, u1, 'Welcome to **Messenger Pro Guild**. All 1,000 catalogue items (`MP-0001`–`MP-1000`) are tracked live in the Admin Feature Registry.', 'text', null, '{}', minAgo(90));

  const m7 = 'msg_07';
  insertMsg.run(m7, convChanGeneral, u2, 'Tip: Use `**bold**`, `*italic*`, `` `code` ``, `@mentions`, and `#hashtags` directly in any conversation.', 'text', null, '{}', minAgo(50));

  db.prepare(`INSERT INTO message_reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)`).run(m3, u1, '👍', minAgo(10));
  db.prepare(`INSERT INTO message_stars (user_id, message_id, is_pinned, folder, created_at) VALUES (?, ?, 1, 'Security', ?)`).run(u1, m3, minAgo(9));

  // Calls history
  db.prepare(`INSERT INTO calls (id, conversation_id, caller_id, peer_id, call_type, status, duration_sec, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run('call_01', convDirect1, u2, u1, 'video', 'ended', 412, minAgo(120), minAgo(113));
  db.prepare(`INSERT INTO calls (id, conversation_id, caller_id, peer_id, call_type, status, duration_sec, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run('call_02', convDirect2, u3, u1, 'voice', 'missed', 0, minAgo(75), minAgo(74));

  // Statuses (24h stories)
  db.prepare(`INSERT INTO statuses (id, user_id, media_type, content, bg_color, font_style, location_tag, audience, expires_at, created_at) VALUES (?, ?, 'text', ?, ?, 'display', ?, 'contacts', ?, ?)`)
    .run('st_01', u2, 'Shipping real-time WebSocket signaling & E2EE safety numbers.', '#1e3a8a', 'San Francisco, CA', futureHrs(20), minAgo(65));
  db.prepare(`INSERT INTO statuses (id, user_id, media_type, content, bg_color, font_style, location_tag, audience, expires_at, created_at) VALUES (?, ?, 'text', ?, ?, 'mono', ?, 'contacts', ?, ?)`)
    .run('st_02', u3, 'Completed cryptographic audit on session rotation & PIN lock.', '#0f172a', 'London, UK', futureHrs(22), minAgo(40));

  // Social feed posts
  const post1 = 'post_01';
  db.prepare(`INSERT INTO social_posts (id, author_id, body, media_url, privacy, hashtags_json, created_at) VALUES (?, ?, ?, ?, 'public', ?, ?)`)
    .run(post1, u1, 'Architectural milestone: phone-only OTP onboarding, real-time messaging, and the 1,000-feature verification registry are running cleanly. #messengerpro #architecture', '/src/assets/images/community_banner_design_1795976812375.jpg', JSON.stringify(['#messengerpro', '#architecture']), minAgo(80));
  db.prepare(`INSERT INTO post_reactions (post_id, user_id, reaction, created_at) VALUES (?, ?, 'like', ?)`).run(post1, u2, minAgo(70));
  db.prepare(`INSERT INTO post_comments (id, post_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)`).run('cmt_01', post1, u3, 'Clean separation between domain logic, SQLite persistence, and Supabase migration artifacts.', minAgo(55));
  db.prepare(`INSERT INTO user_follows (follower_id, following_id, status, created_at) VALUES (?, ?, 'approved', ?)`).run(u1, u2, minAgo(100));
  db.prepare(`INSERT INTO user_follows (follower_id, following_id, status, created_at) VALUES (?, ?, 'approved', ?)`).run(u1, u3, minAgo(100));

  // Tasks, Notes, Calendar Events
  db.prepare(`INSERT INTO tasks (id, user_id, title, description, source_message_id, due_at, completed, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`)
    .run('tsk_01', u1, 'Verify two-account real-time message delivery', 'Sign in with a second phone account and confirm live WebSocket delivery & read receipts.', m3, futureHrs(4), minAgo(15));
  db.prepare(`INSERT INTO tasks (id, user_id, title, description, source_message_id, due_at, completed, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)`)
    .run('tsk_02', u1, 'Review Supabase RLS migration script', 'Audit 202611290001_initial_schema.sql and rls_policies.sql.', null, futureHrs(24), minAgo(95));

  db.prepare(`INSERT INTO notes (id, user_id, title, content, updated_at) VALUES (?, ?, ?, ?, ?)`)
    .run('note_01', u1, 'Release Verification Checklist', '1. Phone OTP verification\n2. Contact discovery\n3. Real-time messaging + attachments\n4. TOTP 2FA & PIN App Lock', minAgo(30));

  db.prepare(`INSERT INTO calendar_events (id, conversation_id, creator_id, title, description, starts_at, meeting_link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run('evt_01', convGroup1, u1, 'Security & Release Readiness Sync', 'Review Phase 7 privacy controls and ARM64 Android build workflow.', futureHrs(3), 'https://messenger.pro/call/release-sync', minAgo(60));

  // Notifications
  db.prepare(`INSERT INTO notifications (id, user_id, category, title, body, link_target, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`)
    .run('ntf_01', u1, 'message', 'Marcus Chen sent a message', 'Confirmed. Every direct thread derives a symmetric 30-digit safety number...', convDirect1, minAgo(14));
  db.prepare(`INSERT INTO notifications (id, user_id, category, title, body, link_target, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`)
    .run('ntf_02', u1, 'call', 'Missed voice call from Priya Patel', 'Tap to return call or inspect call history.', 'calls', minAgo(74));

  // Platform announcement
  db.prepare(`INSERT INTO platform_announcements (id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)`)
    .run('ann_01', u1, 'Messenger Pro Platform Active', 'Phone-number authentication, real-time messaging, and the 1,000-feature verification registry are online.', now);

  ensureSeededDemoPasswords();
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

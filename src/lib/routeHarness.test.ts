import { mock, before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { signAccessToken, signDownloadToken } from '../../server/authCrypto.js';
import { formatBytes } from './storage.js';
import { conversationDigest } from './social.js';

const db = new Database(':memory:');
let counter = 0;

mock.module('../../server/db', {
  namedExports: {
    db,
    initSchema: () => {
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
          public_key TEXT NOT NULL DEFAULT '',
          profile_background_url TEXT,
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
        CREATE TABLE IF NOT EXISTS device_approvals (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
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
        CREATE TABLE IF NOT EXISTS webauthn_credentials (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          credential_id TEXT NOT NULL UNIQUE,
          public_key_spki TEXT NOT NULL,
          sign_count INTEGER NOT NULL DEFAULT 0,
          device_label TEXT NOT NULL DEFAULT 'Platform Authenticator',
          created_at TEXT NOT NULL,
          last_used_at TEXT
        );
        CREATE TABLE IF NOT EXISTS contacts (
          owner_id TEXT NOT NULL,
          contact_user_id TEXT NOT NULL,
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
        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL CHECK (type IN ('direct', 'group', 'channel')),
          title TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '',
          avatar_url TEXT,
          community_id TEXT,
          disappearing_ttl INTEGER NOT NULL DEFAULT 0,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS conversation_members (
          conversation_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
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
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          sender_id TEXT NOT NULL,
          body TEXT NOT NULL DEFAULT '',
          msg_type TEXT NOT NULL DEFAULT 'text',
          reply_to_id TEXT,
          forwarded_from_id TEXT,
          attachment_id TEXT,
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
        CREATE TABLE IF NOT EXISTS message_hides (
          message_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          PRIMARY KEY (message_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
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
        CREATE TABLE IF NOT EXISTS abuse_reports (
          id TEXT PRIMARY KEY,
          reporter_id TEXT NOT NULL,
          target_type TEXT NOT NULL,
          target_id TEXT NOT NULL,
          reason TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'open',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS message_stars (
          user_id TEXT NOT NULL,
          message_id TEXT NOT NULL,
          is_pinned INTEGER NOT NULL DEFAULT 0,
          is_starred INTEGER DEFAULT 1,
          folder TEXT NOT NULL DEFAULT 'Saved',
          created_at TEXT NOT NULL,
          PRIMARY KEY (user_id, message_id)
        );
        CREATE TABLE IF NOT EXISTS group_permission_overrides (
          conversation_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          allow_csv TEXT NOT NULL DEFAULT '',
          deny_csv TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL,
          PRIMARY KEY (conversation_id, user_id)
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
          owner_id TEXT NOT NULL,
          deleted_at TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS community_members (
          community_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'member',
          status TEXT NOT NULL DEFAULT 'approved',
          verified INTEGER NOT NULL DEFAULT 0,
          joined_at TEXT NOT NULL,
          PRIMARY KEY (community_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS notification_mutes (
          user_id TEXT NOT NULL,
          target_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (user_id, target_id)
        );
        CREATE TABLE IF NOT EXISTS community_items (
          id TEXT PRIMARY KEY,
          community_id TEXT NOT NULL,
          channel_id TEXT,
          author_id TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'post',
          title TEXT NOT NULL DEFAULT '',
          body TEXT NOT NULL DEFAULT '',
          metadata_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS message_reactions (
          message_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          emoji TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (message_id, user_id, emoji)
        );
        CREATE TABLE IF NOT EXISTS message_receipts (
          message_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('sent', 'delivered', 'read')),
          updated_at TEXT NOT NULL,
          PRIMARY KEY (message_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          link_target TEXT,
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS notification_prefs (
          user_id TEXT PRIMARY KEY,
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
          user_id TEXT NOT NULL,
          target_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (user_id, target_id)
        );
        CREATE TABLE IF NOT EXISTS user_settings (
          user_id TEXT PRIMARY KEY,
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
          privacy_json TEXT NOT NULL DEFAULT '{}',
          notifications_json TEXT NOT NULL DEFAULT '{}',
          search_history_json TEXT NOT NULL DEFAULT '[]',
          chat_wallpaper TEXT NOT NULL DEFAULT 'default',
          contacts_permission_granted INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS statuses (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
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
          status_id TEXT NOT NULL,
          viewer_id TEXT NOT NULL,
          reaction TEXT,
          viewed_at TEXT NOT NULL,
          PRIMARY KEY (status_id, viewer_id)
        );
        CREATE TABLE IF NOT EXISTS attachments (
          id TEXT PRIMARY KEY,
          uploader_id TEXT NOT NULL,
          filename TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          storage_path TEXT NOT NULL,
          sha256 TEXT NOT NULL,
          view_once INTEGER NOT NULL DEFAULT 0,
          expires_at TEXT,
          created_at TEXT NOT NULL,
          scan_status TEXT NOT NULL DEFAULT 'clean',
          scan_engine TEXT NOT NULL DEFAULT 'builtin_magic_xss_sha256'
        );
        CREATE TABLE IF NOT EXISTS quarantined_hashes (
          sha256 TEXT PRIMARY KEY,
          reason TEXT NOT NULL,
          added_by TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS attachment_audits (
          id TEXT PRIMARY KEY,
          attachment_id TEXT NOT NULL,
          ip_addr TEXT,
          via TEXT NOT NULL DEFAULT 'link',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS status_reactions (
          status_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          emoji TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (status_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS status_reports (
          id TEXT PRIMARY KEY,
          status_id TEXT NOT NULL,
          reporter_id TEXT NOT NULL,
          reason TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS group_activity (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          action TEXT NOT NULL,
          detail TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS message_reactions (
          message_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          emoji TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (message_id, user_id, emoji)
        );
        CREATE TABLE IF NOT EXISTS group_message_pins (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          message_id TEXT NOT NULL,
          pinned_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          UNIQUE (conversation_id, message_id)
        );
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          refresh_token_hash TEXT NOT NULL UNIQUE,
          device_name TEXT NOT NULL,
          device_os TEXT NOT NULL,
          ip_addr TEXT NOT NULL,
          trusted INTEGER NOT NULL DEFAULT 1,
          expires_at TEXT NOT NULL,
          revoked_at TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS quarantined_hashes (
          sha256 TEXT PRIMARY KEY,
          reason TEXT NOT NULL,
          added_by TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS saved_messages (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          message_id TEXT NOT NULL,
          folder_id TEXT,
          note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS saved_folders (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
    },
    seedIfEmpty: () => {},
    newId: (p: string) => `${p}_${++counter}`,
    UPLOAD_DIR: '/tmp',
    DATA_DIR: '/tmp',
  }
});

const { app, server: httpServer } = await import('../../server.js');

let server: any;
let port: number;
let token: string;
const userId = 'u_test';
const sessionId = 's_test';

before(async () => {
  // initSchema is called at module load in server.ts, but mocked; call manually to be safe.
  // (module load already invoked initSchema? server.ts calls initSchema() at top level)
  const now = new Date().toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO users (id, phone_e164, role, account_status, totp_enabled, totp_secret, public_key, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(userId, '+26870000000', 'user', 'active', 1, 'JBSWY3DPEHPK3PXP', 'pk', now, now);
  db.prepare('INSERT INTO user_settings (user_id, privacy_json, notifications_json) VALUES (?,?,?)').run(userId, '{}', '{"sound":true,"vibration":true,"preview_text":true,"quiet_hours":false}');
  db.prepare('INSERT INTO users (id, phone_e164, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('u_peer', '+26870000001', 'user', 'active', 'pk2', 1, now, now);
  db.prepare('INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, created_at) VALUES (?,?,?)').run(userId, 'u_peer', now);
  db.prepare('INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, created_at) VALUES (?,?,?)').run('u_peer', userId, now);
  db.prepare('INSERT INTO auth_audit_logs (id, user_id, phone_e164, event_type, ip_addr, risk_score, metadata_json, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('seed_aud', userId, '+26870000000', 'login', '127.0.0.1', 0, '{}', now);
  db.prepare('INSERT INTO device_approvals (id, user_id, phone_e164, purpose, approval_code_hash, device_name, device_os, ip_addr, status, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run('da_1', userId, '+26870000000', 'login', 'hash', 'My Phone', 'Android', '127.0.0.1', 'pending', future, now);
  db.prepare('INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key_spki, device_label, created_at) VALUES (?,?,?,?,?,?)')
    .run('wc_1', userId, 'cred_1', 'spki', 'My Passkey', now);
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(sessionId, userId, 'hash', 'TestDevice', 'web', '127.0.0.1', future, now);
  token = signAccessToken({ sub: userId, sid: sessionId, role: 'user' }, 900);
  await new Promise<void>((resolve) => {
    server = httpServer;
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function url(p: string) { return `http://127.0.0.1:${port}${p}`; }

test('route harness health route returns healthy', async () => {
  const res = await fetch(url('/api/diagnostics/health'));
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.status, 'healthy');
  assert.equal(body.userCount, 2);
});

test('route harness TOTP setup returns secret and otpauth url', async () => {
  const res = await fetch(url('/api/auth/totp/setup'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(typeof body.secret === 'string' && body.secret.length > 0);
  assert.ok(String(body.otpauthUrl).startsWith('otpauth://totp/'));
});

test('route harness TOTP verify enables with valid code', async () => {
  // First get secret from DB after setup
  const row: any = db.prepare('SELECT totp_secret FROM users WHERE id = ?').get(userId);
  const secret = row.totp_secret;
  const { generateTotpCode } = await import('../../server/authCrypto.js');
  const code = generateTotpCode(secret, 0);
  const res = await fetch(url('/api/auth/totp/verify'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.enabled, true);
  assert.ok(Array.isArray(body.recoveryCodes) && body.recoveryCodes.length === 6);
});

test('route harness session list returns the session', async () => {
  const res = await fetch(url('/api/auth/sessions'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.sessions.length, 1);
  assert.equal(body.sessions[0].id, sessionId);
  assert.equal(body.sessions[0].is_current, true);
});

test('route harness recovery code regeneration returns codes', async () => {
  const res = await fetch(url('/api/auth/totp/recovery-codes/regenerate'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.recoveryCodes) && body.recoveryCodes.length === 6);
});

test('route harness login audit log list returns logs', async () => {
  const res = await fetch(url('/api/auth/audit-logs'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.logs) && body.logs.length >= 1);
  assert.ok(body.logs.some((l: any) => l.event_type === 'login'), 'login event must be logged');
});

test('route harness device approvals list returns approvals', async () => {
  const res = await fetch(url('/api/auth/device-approvals'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.approvals) && body.approvals.length >= 1);
  assert.equal(body.approvals[0].status, 'pending');
});

test('route harness passkey credential list returns credentials', async () => {
  const res = await fetch(url('/api/auth/webauthn/credentials'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.credentials) && body.credentials.length >= 1);
  assert.equal(body.credentials[0].device_label, 'My Passkey');
});

test('route harness single session delete returns ok', async () => {
  // create a second session to delete
  const now = new Date().toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('s_other', userId, 'hash2', 'Other', 'web', '127.0.0.1', future, now);
  const res = await fetch(url('/api/auth/sessions/s_other'), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
});

test('route harness account delete schedules deletion', async () => {
  const res = await fetch(url('/api/auth/account/delete'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.scheduled, true);
  assert.equal(body.graceDays, 30);
});

test('route harness conversation create returns id', async () => {
  const res = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(typeof body.conversationId === 'string' && body.conversationId.length > 0);
});

test('route harness contact add returns ok', async () => {
  const res = await fetch(url('/api/contacts'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contactUserId: 'u_peer' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.contactUserId, 'u_peer');
});

test('route harness message send returns message', async () => {
  // create conversation first
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const cBody: any = await cRes.json();
  const convId = cBody.conversationId;
  const res = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'hello world' }),
  });
  const body: any = await res.json();
  assert.equal(res.status, 201);
  assert.equal(body.message.body, 'hello world');
  assert.equal(body.message.sender_id, userId);
});

test('route harness message list returns messages', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const cBody: any = await cRes.json();
  const convId = cBody.conversationId;
  // send one
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'listed msg' }),
  });
  const res = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.messages) && body.messages.length >= 1);
  assert.ok(body.messages.some((m: any) => m.body === 'listed msg'));
});



test('route harness contact block returns ok', async () => {
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_blocked: true }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
});



test('route harness contact list returns contacts', async () => {
  // ensure a contact exists
  await fetch(url('/api/contacts'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contactUserId: 'u_peer' }),
  });
  const res = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.contacts) && body.contacts.length >= 1);
  assert.ok(body.contacts.some((c: any) => c.contact_user_id === 'u_peer'));
});

test('route harness contact unblock returns ok', async () => {
  // block then unblock
  await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_blocked: true }),
  });
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_blocked: false }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
});

test('route harness settings privacy write and read back', async () => {
  const patchRes = await fetch(url('/api/settings'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ privacy: { last_seen: 'nobody' } }),
  });
  assert.equal(patchRes.status, 200);
  const patchBody: any = await patchRes.json();
  assert.equal(patchBody.settings.privacy.last_seen, 'nobody');
  const getRes = await fetch(url('/api/settings'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(getRes.status, 200);
  const getBody: any = await getRes.json();
  assert.equal(getBody.settings.privacy.last_seen, 'nobody');
});


test('route harness status post text returns id', async () => {
  const res = await fetch(url('/api/statuses'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'hello status', kind: 'text' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.ok(typeof body.id === 'string' && body.id.length > 0);
});

test('route harness status list returns statuses', async () => {
  await fetch(url('/api/statuses'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'listed status', kind: 'text' }),
  });
  const res = await fetch(url('/api/statuses'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.statuses) && body.statuses.length >= 1);
  assert.ok(body.statuses.some((st: any) => st.body === 'listed status' || st.content === 'listed status'));
});

test('route harness status view and viewers list', async () => {
  const cRes = await fetch(url('/api/statuses'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'viewed status', kind: 'text' }),
  });
  const statusId = (await cRes.json()).id;
  // peer session + token
  const peerSid = 'peer_status_sess';
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(peerSid, 'u_peer', peerSid + '_hash', 'PeerDev', 'web', '127.0.0.1', future, new Date().toISOString());
  const peerToken = signAccessToken({ sub: 'u_peer', sid: peerSid, role: 'user' }, 900);
  const vRes = await fetch(url(`/api/statuses/${statusId}/view`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${peerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(vRes.status, 200);
  const viewersRes = await fetch(url(`/api/statuses/${statusId}/viewers`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(viewersRes.status, 200);
  const vb: any = await viewersRes.json();
  assert.ok(Array.isArray(vb.viewers) && vb.viewers.length >= 1);
  assert.ok(vb.viewers.some((v: any) => v.viewer_id === 'u_peer'));
});

test('route harness status delete returns ok', async () => {
  const cRes = await fetch(url('/api/statuses'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'to delete', kind: 'text' }),
  });
  const statusId = (await cRes.json()).id;
  const res = await fetch(url(`/api/statuses/${statusId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
});

test('route harness attachment upload returns id and download url', async () => {
  const b64 = Buffer.from('hello file').toString('base64');
  const res = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'test.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.ok(typeof body.attachment.id === 'string');
  assert.ok(typeof body.attachment.download_url === 'string');
});

test('route harness signed download link returns file', async () => {
  const b64 = Buffer.from('download me').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'dl.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  const downloadUrl = upBody.attachment.download_url;
  const res = await fetch(url(downloadUrl));
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.equal(text, 'download me');
});

test('route harness attachment audit recorded on download', async () => {
  const b64 = Buffer.from('audit me').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'aud.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  const attId = upBody.attachment.id;
  const downloadUrl = upBody.attachment.download_url;
  await fetch(url(downloadUrl));
  const row = db.prepare('SELECT COUNT(*) as c FROM attachment_audits WHERE attachment_id = ?').get(attId) as { c: number };
  assert.ok(row.c >= 1);
});

test('route harness attachment delete returns deleted', async () => {
  const b64 = Buffer.from('delete me').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'del.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.deleted, true);
});

test('route harness thread gallery returns uploaded media', async () => {
  // upload attachment
  const b64 = Buffer.from('gallery file').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'gal.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  // create conversation
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  // send message referencing attachment
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'see file', attachment_id: attId }),
  });
  const res = await fetch(url(`/api/conversations/${convId}/media`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.items) && body.items.length >= 1);
  assert.ok(body.items.some((it: any) => it.id === attId));
});

test('route harness group create returns id', async () => {
  const res = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Test Group', memberIds: ['u_peer'] }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(typeof body.conversationId === 'string' && body.conversationId.length > 0);
});

test('route harness group add member returns added', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'AddMem Group' }),
  });
  const convId = (await cRes.json()).conversationId;
  const res = await fetch(url(`/api/conversations/${convId}/members`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberIds: ['u_peer'] }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.added, 1);
});

test('route harness group remove member returns removed', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'RemMem Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const res = await fetch(url(`/api/groups/${convId}/members/u_peer/remove`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.removed, true);
});

test('route harness group leave returns left', async () => {
  // peer creates group including userId
  const peerSid = 'peer_grp_sess';
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(peerSid, 'u_peer', peerSid + '_hash', 'PeerDev', 'web', '127.0.0.1', future, new Date().toISOString());
  const peerToken = signAccessToken({ sub: 'u_peer', sid: peerSid, role: 'user' }, 900);
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${peerToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Leave Group', memberIds: [userId] }),
  });
  const convId = (await cRes.json()).conversationId;
  const res = await fetch(url(`/api/groups/${convId}/leave`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.left, true);
});

test('route harness attachment rename returns ok', async () => {
  const b64 = Buffer.from('rename me').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'old.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}/rename`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'new.txt' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.filename, 'new.txt');
});


test('route harness signed link no token refused', async () => {
  const b64 = Buffer.from('secret').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'sec.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}`));
  assert.equal(res.status, 403);
});

test('route harness signed link broken signature refused', async () => {
  const b64 = Buffer.from('secret2').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'sec2.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}?token=123.badsig`));
  assert.equal(res.status, 403);
});

test('route harness signed link expired refused', async () => {
  const b64 = Buffer.from('secret3').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'sec3.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const expiredToken = signDownloadToken(attId, -1);
  const res = await fetch(url(`/api/attachments/${attId}?token=${encodeURIComponent(expiredToken)}`));
  assert.equal(res.status, 403);
});

test('route harness signed link valid returns file', async () => {
  const b64 = Buffer.from('okfile').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'ok.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  const res = await fetch(url(upBody.attachment.download_url));
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'okfile');
});

test('route harness rename no extension refused', async () => {
  const b64 = Buffer.from('r').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'r.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}/rename`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'noextension' }),
  });
  assert.equal(res.status, 400);
  const body: any = await res.json();
  assert.equal(body.error, 'Keep the file extension');
});

test('route harness rename over 120 refused', async () => {
  const b64 = Buffer.from('r2').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'r2.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const longName = 'a'.repeat(120) + '.txt';
  const res = await fetch(url(`/api/attachments/${attId}/rename`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: longName }),
  });
  assert.equal(res.status, 400);
  const body: any = await res.json();
  assert.equal(body.error, 'Keep the name under 120 letters');
});

test('route harness rename good returns ok', async () => {
  const b64 = Buffer.from('r3').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'r3.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const res = await fetch(url(`/api/attachments/${attId}/rename`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'good.txt' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.filename, 'good.txt');
});

test('route harness delete used in message refused', async () => {
  const b64 = Buffer.from('used').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'used.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'has file', attachment_id: attId }),
  });
  const res = await fetch(url(`/api/attachments/${attId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 409);
  const body: any = await res.json();
  assert.equal(body.error, 'This file is part of a message. Delete the message first.');
});

test('route harness group gallery returns shared file', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Gallery Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'shared doc', msg_type: 'file' }),
  });
  const res = await fetch(url(`/api/groups/${convId}/gallery`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.gallery.files) && body.gallery.files.length >= 1);
});

test('route harness file forwarding returns count', async () => {
  // source conversation
  const sRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const srcConvId = (await sRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${srcConvId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'forward me' }),
  });
  const msgId = (await mRes.json()).message.id;
  // target conversation
  const tRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const tgtConvId = (await tRes.json()).conversationId;
  const res = await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: [msgId], targetConversationIds: [tgtConvId] }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.ok(body.forwardedCount >= 1);
});

test('route harness file size display on upload', async () => {
  const b64 = Buffer.from('hello size').toString('base64');
  const res = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'size.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.equal(body.attachment.size_bytes, 10);
});

test('route harness text file sharing upload', async () => {
  const b64 = Buffer.from('text content').toString('base64');
  const res = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'note.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.equal(body.attachment.filename, 'note.txt');
});

test('route harness shared document gallery', async () => {
  const b64 = Buffer.from('doc').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'doc.pdf', mimeType: 'application/pdf', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'doc msg', msg_type: 'file', attachment_id: attId }),
  });
  const res = await fetch(url(`/api/conversations/${convId}/media`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.items) && body.items.length >= 1);
});

test('route harness file preview inline disposition', async () => {
  const b64 = Buffer.from('preview me').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'preview.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  const res = await fetch(url(upBody.attachment.download_url));
  assert.equal(res.status, 200);
  assert.match(String(res.headers.get('content-disposition') || ''), /inline/);
});


test('route harness file forwarding keeps attachment reference', async () => {
  const b64 = Buffer.from('fwdfile').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'fwd.txt', mimeType: 'text/plain', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  // source
  const sRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const srcConvId = (await sRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${srcConvId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'file msg', msg_type: 'file', attachment_id: attId }),
  });
  const msgId = (await mRes.json()).message.id;
  // target
  const tRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const tgtConvId = (await tRes.json()).conversationId;
  await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: [msgId], targetConversationIds: [tgtConvId] }),
  });
  const listRes = await fetch(url(`/api/conversations/${tgtConvId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const fwd = (listBody.messages || []).find((m: any) => m.forwarded_from_id === msgId);
  assert.ok(fwd, 'forwarded message present');
  assert.equal(fwd.attachment_id, attId);
});

test('route harness file size formatter bytes kb mb gb', async () => {
  assert.equal(formatBytes(500), '500 B');
  assert.equal(formatBytes(5000), '4.9 KB');
  assert.equal(formatBytes(5000000), '4.8 MB');
  assert.equal(formatBytes(5000000000), '4.7 GB');
});

test('route harness text md csv file sharing accepted', async () => {
  for (const [filename, mime] of [['a.txt', 'text/plain'], ['b.md', 'text/markdown'], ['c.csv', 'text/csv']]) {
    const b64 = Buffer.from('content').toString('base64');
    const res = await fetch(url('/api/attachments/upload'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, mimeType: mime, base64Data: b64 }),
    });
    assert.equal(res.status, 201);
    const body: any = await res.json();
    assert.equal(body.attachment.mime_type, mime);
    assert.equal(body.attachment.filename, filename);
  }
});

test('route harness image preview inline', async () => {
  const b64 = Buffer.from('imgbytes').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'pic.png', mimeType: 'image/png', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  const res = await fetch(url(upBody.attachment.download_url));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.match(String(res.headers.get('content-disposition') || ''), /inline/);
});

test('route harness image forwarding keeps attachment reference', async () => {
  const b64 = Buffer.from('imgfwd').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'imgfwd.png', mimeType: 'image/png', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const sRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const srcConvId = (await sRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${srcConvId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'image msg', msg_type: 'image', attachment_id: attId }),
  });
  const msgId = (await mRes.json()).message.id;
  const tRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const tgtConvId = (await tRes.json()).conversationId;
  await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: [msgId], targetConversationIds: [tgtConvId] }),
  });
  const listRes = await fetch(url(`/api/conversations/${tgtConvId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const fwd = (listBody.messages || []).find((m: any) => m.forwarded_from_id === msgId);
  assert.ok(fwd, 'forwarded image present');
  assert.equal(fwd.attachment_id, attId);
});

test('route harness group message reply stores reply_to_id', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Reply Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const m1Res = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'first' }),
  });
  const firstId = (await m1Res.json()).message.id;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'reply', reply_to_id: firstId }),
  });
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const reply = (listBody.messages || []).find((m: any) => m.body === 'reply');
  assert.ok(reply, 'reply present');
  assert.equal(reply.reply_to_id, firstId);
});

test('route harness group message reaction toggles', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'react me' }),
  });
  const msgId = (await mRes.json()).message.id;
  const r1 = await fetch(url(`/api/messages/${msgId}/react`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ emoji: '👍' }),
  });
  assert.equal(r1.status, 200);
  const b1: any = await r1.json();
  assert.equal(b1.ok, true);
  const r2 = await fetch(url(`/api/messages/${msgId}/react`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ emoji: '👍' }),
  });
  assert.equal(r2.status, 200);
  const b2: any = await r2.json();
  assert.equal(b2.ok, true);
});

test('route harness group message edit updates body', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'original' }),
  });
  const msgId = (await mRes.json()).message.id;
  const eRes = await fetch(url(`/api/messages/${msgId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'edited' }),
  });
  assert.equal(eRes.status, 200);
  const eBody: any = await eRes.json();
  assert.equal(eBody.ok, true);
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.equal(msg.body, 'edited');
});

test('route harness group pin stores pin', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Pin Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'pin me' }),
  });
  const msgId = (await mRes.json()).message.id;
  const pRes = await fetch(url(`/api/groups/${convId}/pins`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageId: msgId }),
  });
  assert.equal(pRes.status, 201);
  const pBody: any = await pRes.json();
  assert.equal(pBody.pinned, true);
  const gRes = await fetch(url(`/api/groups/${convId}/pins`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const gBody: any = await gRes.json();
  assert.ok(Array.isArray(gBody.pins) && gBody.pins.length >= 1);
  assert.ok(gBody.pins.some((p: any) => p.message_id === msgId));
});

test('route harness generic file sharing accepted', async () => {
  const b64 = Buffer.from('zipdata').toString('base64');
  const res = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'archive.zip', mimeType: 'application/zip', base64Data: b64 }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.equal(body.attachment.filename, 'archive.zip');
});


test('route harness image preview and download link', async () => {
  const b64 = Buffer.from('imgdl').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'imgdl.png', mimeType: 'image/png', base64Data: b64 }),
  });
  const upBody: any = await upRes.json();
  // inline preview
  const previewRes = await fetch(url(upBody.attachment.download_url));
  assert.equal(previewRes.status, 200);
  assert.match(String(previewRes.headers.get('content-disposition') || ''), /inline/);
  // download link returns file bytes
  const dlRes = await fetch(url(upBody.attachment.download_url));
  assert.equal(dlRes.status, 200);
  assert.equal(await dlRes.text(), 'imgdl');
});

test('route harness image forwarding keeps caption', async () => {
  const b64 = Buffer.from('imgcap').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'cap.png', mimeType: 'image/png', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const sRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const srcConvId = (await sRes.json()).conversationId;
  const caption = 'my caption text';
  const mRes = await fetch(url(`/api/conversations/${srcConvId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: caption, msg_type: 'image', attachment_id: attId }),
  });
  const msgId = (await mRes.json()).message.id;
  const tRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const tgtConvId = (await tRes.json()).conversationId;
  await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: [msgId], targetConversationIds: [tgtConvId] }),
  });
  const listRes = await fetch(url(`/api/conversations/${tgtConvId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const fwd = (listBody.messages || []).find((m: any) => m.forwarded_from_id === msgId);
  assert.ok(fwd, 'forwarded image present');
  assert.equal(fwd.body, caption);
});

test('route harness reply carries quoted preview', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const parentBody = 'parent message text';
  const m1Res = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: parentBody }),
  });
  const firstId = (await m1Res.json()).message.id;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'reply', reply_to_id: firstId }),
  });
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const reply = (listBody.messages || []).find((m: any) => m.body === 'reply');
  assert.ok(reply, 'reply present');
  assert.ok(reply.reply_preview, 'quoted preview present');
  assert.equal(reply.reply_preview.body, parentBody);
});

test('route harness generic file gallery download link', async () => {
  const b64 = Buffer.from('zipbytes').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'archive2.zip', mimeType: 'application/zip', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'zip msg', msg_type: 'file', attachment_id: attId }),
  });
  const mediaRes = await fetch(url(`/api/conversations/${convId}/media`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const mediaBody: any = await mediaRes.json();
  const item = (mediaBody.items || []).find((it: any) => it.id === attId);
  assert.ok(item, 'file item in gallery');
  const link = `/api/attachments/${item.id}?token=${encodeURIComponent(signDownloadToken(item.id))}`;
  const dlRes = await fetch(url(link));
  assert.equal(dlRes.status, 200);
  assert.equal(await dlRes.text(), 'zipbytes');
});

test('route harness group message forwarding', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Fwd Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'group fwd' }),
  });
  const msgId = (await mRes.json()).message.id;
  // target group
  const c2Res = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Fwd Group 2', memberIds: ['u_peer'] }),
  });
  const tgtConvId = (await c2Res.json()).conversationId;
  const fwdRes = await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: [msgId], targetConversationIds: [tgtConvId] }),
  });
  assert.equal(fwdRes.status, 201);
  const fwdBody: any = await fwdRes.json();
  assert.ok(fwdBody.forwardedCount >= 1);
  const listRes = await fetch(url(`/api/conversations/${tgtConvId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const fwd = (listBody.messages || []).find((m: any) => m.forwarded_from_id === msgId);
  assert.ok(fwd, 'forwarded group message present');
});

test('route harness group message deletion', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Del Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'delete me' }),
  });
  const msgId = (await mRes.json()).message.id;
  const delRes = await fetch(url(`/api/messages/${msgId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  const delBody: any = await delRes.json();
  assert.equal(delBody.ok, true);
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.equal(msg.body, 'This message was deleted.');
});

test('route harness group muting', async () => {
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Mute Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const muteRes = await fetch(url('/api/notifications/mutes'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetType: 'group', targetId: convId }),
  });
  assert.equal(muteRes.status, 201);
  const muteBody: any = await muteRes.json();
  assert.equal(muteBody.muted, `group:${convId}`);
});

test('route harness group voice message', async () => {
  const b64 = Buffer.from('audio').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'voice.mp3', mimeType: 'audio/mpeg', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Voice Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'voice note', msg_type: 'audio', attachment_id: attId }),
  });
  assert.equal(mRes.status, 201);
  const msgId = (await mRes.json()).message.id;
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.equal(msg.msg_type, 'audio');
});

test('route harness community creation', async () => {
  const res = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Community', description: 'desc', is_public: true }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.ok(typeof body.communityId === 'string' && body.communityId.length > 0);
  assert.ok(typeof body.channelId === 'string' && body.channelId.length > 0);
});

test('route harness community search', async () => {
  const name = 'SearchableComm_' + Date.now();
  await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: 'find me', is_public: true }),
  });
  const res = await fetch(url(`/api/communities/search?q=${encodeURIComponent(name)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.communities));
  assert.ok(body.communities.some((c: any) => c.name === name));
});


test('route harness community creation full', async () => {
  const name = 'FullComm_' + Date.now();
  const desc = 'a description';
  const rules = 'be nice';
  const res = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: desc, is_public: false, rules }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  const listRes = await fetch(url('/api/communities'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const comm = (listBody.communities || []).find((c: any) => c.id === body.communityId);
  assert.ok(comm, 'community present');
  assert.equal(comm.name, name);
  assert.equal(comm.description, desc);
  assert.equal(comm.is_public, false);
  assert.equal(comm.rules, rules);
  assert.equal(comm.owner_id, 'u_test');
  assert.ok(Array.isArray(comm.channels));
  assert.ok(comm.channels.some((ch: any) => ch.title === 'General'));
});

test('route harness community search by body', async () => {
  const name = 'SearchComm_' + Date.now();
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: 'desc', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  const needle = 'needleword_' + Date.now();
  await fetch(url(`/api/communities/${commId}/items`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'post', title: 'a post', body: 'contains ' + needle }),
  });
  await fetch(url(`/api/communities/${commId}/items`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'file', title: 'a file', body: 'file body ' + needle }),
  });
  const res = await fetch(url(`/api/communities/${commId}/item-search?q=${encodeURIComponent(needle)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.results));
  assert.ok(body.results.length >= 2);
  assert.ok(body.results.some((r: any) => r.kind === 'post'));
  assert.ok(body.results.some((r: any) => r.kind === 'file'));
});

test('route harness group audio message media url and duration', async () => {
  const b64 = Buffer.from('audiobytes').toString('base64');
  const upRes = await fetch(url('/api/attachments/upload'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'audio2.mp3', mimeType: 'audio/mpeg', base64Data: b64 }),
  });
  const attId = (await upRes.json()).attachment.id;
  const cRes = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Audio Group', memberIds: ['u_peer'] }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'audio msg', msg_type: 'audio', attachment_id: attId, metadata: { duration: 42 } }),
  });
  assert.equal(mRes.status, 201);
  const msgId = (await mRes.json()).message.id;
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.ok(msg.attachment && typeof msg.attachment.download_url === 'string' && msg.attachment.download_url.length > 0);
  assert.equal(msg.metadata.duration, 42);
});

test('route harness public community', async () => {
  const name = 'PublicComm_' + Date.now();
  const res = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: 'pub', is_public: true }),
  });
  assert.equal(res.status, 201);
  const commId = (await res.json()).communityId;
  const listRes = await fetch(url('/api/communities'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const comm = (listBody.communities || []).find((c: any) => c.id === commId);
  assert.ok(comm);
  assert.equal(comm.is_public, true);
});

test('route harness private community', async () => {
  const name = 'PrivateComm_' + Date.now();
  const res = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: 'priv', is_public: false }),
  });
  assert.equal(res.status, 201);
  const commId = (await res.json()).communityId;
  const listRes = await fetch(url('/api/communities'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const comm = (listBody.communities || []).find((c: any) => c.id === commId);
  assert.ok(comm);
  assert.equal(comm.is_public, false);
});

test('route harness community discovery lists public', async () => {
  const name = 'DiscoverComm_' + Date.now();
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description: 'discover', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  const res = await fetch(url('/api/communities'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.communities));
  assert.ok(body.communities.some((c: any) => c.id === commId && c.is_public === true));
});

test('route harness community channel creation', async () => {
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'ChanComm_' + Date.now(), description: 'd', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  const res = await fetch(url(`/api/communities/${commId}/channels`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Announcements', description: 'ann' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.ok(typeof body.channelId === 'string' && body.channelId.length > 0);
  const listRes = await fetch(url('/api/communities'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const comm = (listBody.communities || []).find((c: any) => c.id === commId);
  assert.ok(comm.channels.some((ch: any) => ch.id === body.channelId && ch.title === 'Announcements'));
});

test('route harness community invitation', async () => {
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'InviteComm_' + Date.now(), description: 'd', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  const res = await fetch(url(`/api/communities/${commId}/invites`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_url: 'https://example.com' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  assert.ok(typeof body.code === 'string' && body.code.length > 0);
  assert.ok(typeof body.link === 'string' && body.link.length > 0);
});

test('route harness community files', async () => {
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'FilesComm_' + Date.now(), description: 'd', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  const postRes = await fetch(url(`/api/communities/${commId}/items`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'file', title: 'report.pdf', body: 'a file' }),
  });
  assert.equal(postRes.status, 201);
  const itemId = (await postRes.json()).id;
  const listRes = await fetch(url(`/api/communities/${commId}/items`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(listRes.status, 200);
  const listBody: any = await listRes.json();
  assert.ok(Array.isArray(listBody.items));
  assert.ok(listBody.items.some((it: any) => it.id === itemId && it.kind === 'file'));
});

test('route harness community activity feed', async () => {
  const createRes = await fetch(url('/api/communities'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'ActComm_' + Date.now(), description: 'd', is_public: true }),
  });
  const commId = (await createRes.json()).communityId;
  await fetch(url(`/api/communities/${commId}/items`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'post', title: 'hello', body: 'activity' }),
  });
  const res = await fetch(url(`/api/communities/${commId}/activity`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.feed));
  assert.ok(body.feed.length >= 1);
});


test('route harness favorite contact', async () => {
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_favorite: true }),
  });
  assert.equal(res.status, 200);
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contact = (listBody.contacts || []).find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_favorite, true);
});

test('route harness unfavorite contact', async () => {
  await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_favorite: true }),
  });
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_favorite: false }),
  });
  assert.equal(res.status, 200);
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contact = (listBody.contacts || []).find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_favorite, false);
});

test('route harness pin contact', async () => {
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: true }),
  });
  assert.equal(res.status, 200);
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contact = (listBody.contacts || []).find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_pinned, true);
});

test('route harness unpin contact', async () => {
  await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: true }),
  });
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: false }),
  });
  assert.equal(res.status, 200);
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contact = (listBody.contacts || []).find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_pinned, false);
});

test('route harness pinned messages list', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'pin me msg' }),
  });
  const msgId = (await mRes.json()).message.id;
  const starRes = await fetch(url(`/api/messages/${msgId}/star`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: true }),
  });
  assert.equal(starRes.status, 200);
  const starBody: any = await starRes.json();
  assert.equal(starBody.pinned, true);
  const listRes = await fetch(url('/api/messages/starred'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(listRes.status, 200);
  const listBody: any = await listRes.json();
  assert.ok(Array.isArray(listBody.messages));
  assert.ok(listBody.messages.some((m: any) => m.id === msgId));
});

test('route harness conversation archiving', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const res = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ archived: true }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const orgRes = await fetch(url('/api/chats/organized?folder=Archived'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const orgBody: any = await orgRes.json();
  const chat = (orgBody.chats || orgBody.conversations || []).find((c: any) => c.id === convId);
  assert.ok(chat);
  assert.equal(chat.archived, true);
});

test('route harness conversation unarchiving', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ archived: true }),
  });
  const res = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ archived: false }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const orgRes = await fetch(url('/api/chats/organized'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const orgBody: any = await orgRes.json();
  const chat = (orgBody.chats || orgBody.conversations || []).find((c: any) => c.id === convId);
  assert.ok(chat);
  assert.equal(chat.archived, false);
});

test('route harness conversation pinning', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const res = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pinned: true }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const orgRes = await fetch(url('/api/chats/organized'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const orgBody: any = await orgRes.json();
  const chat = (orgBody.chats || orgBody.conversations || []).find((c: any) => c.id === convId);
  assert.ok(chat);
  assert.equal(chat.pinned, true);
});

test('route harness conversation unpinning', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pinned: true }),
  });
  const res = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pinned: false }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const orgRes = await fetch(url('/api/chats/organized'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const orgBody: any = await orgRes.json();
  const chat = (orgBody.chats || orgBody.conversations || []).find((c: any) => c.id === convId);
  assert.ok(chat);
  assert.equal(chat.pinned, false);
});

test('route harness message search', async () => {
  const unique = 'findterm_' + Date.now();
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'hello ' + unique }),
  });
  const res = await fetch(url(`/api/search?q=${encodeURIComponent(unique)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.messages));
  assert.ok(body.messages.some((m: any) => String(m.body || '').includes(unique)));
});


test('route harness favorite contact filter and sort first', async () => {
  await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_favorite: true }),
  });
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contacts = listBody.contacts || [];
  const contact = contacts.find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_favorite, true);
  assert.equal(contacts[0].contact_user_id === 'u_peer' || contacts[0].user_id === 'u_peer', true);
});

test('route harness pin contact filter and sort first', async () => {
  await fetch(url('/api/contacts/u_peer'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: true }),
  });
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contacts = listBody.contacts || [];
  const contact = contacts.find((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer');
  assert.ok(contact);
  assert.equal(contact.is_pinned, true);
  assert.equal(contacts[0].contact_user_id === 'u_peer' || contacts[0].user_id === 'u_peer', true);
});

test('route harness starred gallery includes pinned and starred', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const m1Res = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'star me' }),
  });
  const msg1Id = (await m1Res.json()).message.id;
  const m2Res = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'pin me' }),
  });
  const msg2Id = (await m2Res.json()).message.id;
  await fetch(url(`/api/messages/${msg1Id}/star`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ starred: true }),
  });
  await fetch(url(`/api/messages/${msg2Id}/star`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_pinned: true }),
  });
  const listRes = await fetch(url('/api/messages/starred'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(listRes.status, 200);
  const listBody: any = await listRes.json();
  const ids = (listBody.messages || []).map((m: any) => m.id);
  assert.ok(ids.includes(msg1Id));
  assert.ok(ids.includes(msg2Id));
});

test('route harness archived chat absent from default list', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ archived: true }),
  });
  const defaultRes = await fetch(url('/api/chats/organized'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const defaultBody: any = await defaultRes.json();
  const defaultChats = defaultBody.chats || defaultBody.conversations || [];
  assert.ok(!defaultChats.some((c: any) => c.id === convId));
  const archivedRes = await fetch(url('/api/chats/organized?folder=Archived'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const archivedBody: any = await archivedRes.json();
  const archivedChats = archivedBody.chats || archivedBody.conversations || [];
  assert.ok(archivedChats.some((c: any) => c.id === convId));
});

test('route harness pinned chats sort first', async () => {
  const c1Res = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'First Chat', memberIds: ['u_peer'] }),
  });
  const conv1Id = (await c1Res.json()).conversationId;
  const c2Res = await fetch(url('/api/conversations/group'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Second Chat', memberIds: ['u_peer'] }),
  });
  const c2Body: any = await c2Res.json();
  const conv2Id = c2Body.conversationId;
  await fetch(url(`/api/conversations/${conv2Id}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pinned: true }),
  });
  const orgRes = await fetch(url('/api/chats/organized?sort=priority'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const orgBody: any = await orgRes.json();
  const chats = orgBody.chats || orgBody.conversations || [];
  const idx1 = chats.findIndex((c: any) => c.id === conv1Id);
  const idx2 = chats.findIndex((c: any) => c.id === conv2Id);
  assert.ok(idx2 >= 0 && idx1 >= 0);
  assert.ok(idx2 < idx1);
});

test('route harness message search opens conversation', async () => {
  const unique = 'openterm_' + Date.now();
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'hello ' + unique }),
  });
  const msgId = (await mRes.json()).message.id;
  const searchRes = await fetch(url(`/api/search?q=${encodeURIComponent(unique)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const searchBody: any = await searchRes.json();
  const hit = (searchBody.messages || []).find((m: any) => String(m.body || '').includes(unique));
  assert.ok(hit);
  assert.equal(hit.conversation_id, convId);
  const convRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const convBody: any = await convRes.json();
  assert.ok((convBody.messages || []).some((m: any) => m.id === msgId));
});

test('route harness remove contact', async () => {
  const res = await fetch(url('/api/contacts/u_peer'), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.ok(res.status === 200 || res.status === 204);
  const listRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const contacts = listBody.contacts || [];
  assert.ok(!contacts.some((c: any) => c.contact_user_id === 'u_peer' || c.user_id === 'u_peer'));
});

test('route harness delete own message', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'delete me now' }),
  });
  const msgId = (await mRes.json()).message.id;
  const delRes = await fetch(url(`/api/messages/${msgId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  const delBody: any = await delRes.json();
  assert.equal(delBody.ok, true);
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.equal(msg.body, 'This message was deleted.');
});

test('route harness receive text message', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const bodyText = 'received text ' + Date.now();
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: bodyText }),
  });
  assert.equal(mRes.status, 201);
  const msgId = (await mRes.json()).message.id;
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  assert.ok((listBody.messages || []).some((m: any) => m.id === msgId && m.body === bodyText));
});

test('route harness message timestamps', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'timestamped' }),
  });
  const msgId = (await mRes.json()).message.id;
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  const msg = (listBody.messages || []).find((m: any) => m.id === msgId);
  assert.ok(msg);
  assert.ok(typeof msg.created_at === 'string' && msg.created_at.length > 0);
});


test('route harness receive text message real time', async () => {
  const { WebSocket } = await import('ws');
  const future = new Date(Date.now() + 3600_000).toISOString();
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('s_peer', 'u_peer', 'hash2', 'TestDevice', 'web', '127.0.0.1', future, now);
  const peerToken = signAccessToken({ sub: 'u_peer', sid: 's_peer', role: 'user' }, 900);
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await new Promise<void>((resolve, reject) => {
    ws.on('open', () => resolve());
    ws.on('error', (e) => reject(e));
  });
  ws.send(JSON.stringify({ event: 'auth:hello', payload: { token: peerToken } }));
  await new Promise<void>((resolve) => {
    ws.on('message', (raw: any) => {
      const m = JSON.parse(raw.toString());
      if (m.event === 'auth:ack') resolve();
    });
  });
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const bodyText = 'realtime ' + Date.now();
  const received = new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout waiting for message:new')), 2000);
    ws.on('message', (raw: any) => {
      const m = JSON.parse(raw.toString());
      if (m.event === 'message:new' && m.payload?.conversationId === convId) {
        clearTimeout(timer);
        resolve(m.payload.message);
      }
    });
  });
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: bodyText }),
  });
  assert.equal(mRes.status, 201);
  const msg: any = await received;
  assert.equal(msg.body, bodyText);
  ws.close();
});


test('route harness typing indicator real time', async () => {
  const { WebSocket } = await import('ws');
  const future = new Date(Date.now() + 3600_000).toISOString();
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('s_peer2', 'u_peer', 'hash_typing', 'TestDevice', 'web', '127.0.0.1', future, now);
  const peerToken = signAccessToken({ sub: 'u_peer', sid: 's_peer2', role: 'user' }, 900);

  const wsSender = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const wsRecv = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await Promise.all([
    new Promise<void>((res, rej) => { wsSender.on('open', () => res()); wsSender.on('error', rej); }),
    new Promise<void>((res, rej) => { wsRecv.on('open', () => res()); wsRecv.on('error', rej); }),
  ]);
  wsSender.send(JSON.stringify({ event: 'auth:hello', payload: { token } }));
  wsRecv.send(JSON.stringify({ event: 'auth:hello', payload: { token: peerToken } }));
  await Promise.all([
    new Promise<void>((res) => { wsSender.on('message', (raw: any) => { const m = JSON.parse(raw.toString()); if (m.event === 'auth:ack') res(); }); }),
    new Promise<void>((res) => { wsRecv.on('message', (raw: any) => { const m = JSON.parse(raw.toString()); if (m.event === 'auth:ack') res(); }); }),
  ]);

  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;

  const received = new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 2000);
    wsRecv.on('message', (raw: any) => {
      const m = JSON.parse(raw.toString());
      if (m.event === 'typing:start' && m.payload?.conversationId === convId) {
        clearTimeout(timer);
        resolve(m.payload);
      }
    });
  });
  wsSender.send(JSON.stringify({ event: 'typing:start', payload: { conversationId: convId } }));
  const payload: any = await received;
  assert.equal(payload.conversationId, convId);
  wsSender.close();
  wsRecv.close();
});

test('route harness bio editing', async () => {
  const bio = 'hello bio ' + Date.now();
  const res = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', bio }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.user.bio, bio);
});

test('route harness username display', async () => {
  const username = 'user_' + Date.now();
  const res = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', username }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.user.username, username);
});

test('route harness profile photo', async () => {
  const avatar = 'https://example.com/photo.png';
  const res = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', avatar_url: avatar }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.user.avatar_url, avatar);
});

test('route harness profile photo removal', async () => {
  const res = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', avatar_url: '' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.user.avatar_url, null);
});

test('route harness message pagination', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  for (let i = 0; i < 11; i++) {
    await fetch(url(`/api/conversations/${convId}/messages`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'msg ' + i }),
    });
  }
  const res = await fetch(url(`/api/conversations/${convId}/messages?limit=10`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.messages));
  assert.ok(body.messages.length <= 10);
  assert.equal(body.hasMore, true);
});

test('route harness older message loading', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  for (let i = 0; i < 11; i++) {
    await fetch(url(`/api/conversations/${convId}/messages`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'oldmsg ' + i }),
    });
  }
  const firstRes = await fetch(url(`/api/conversations/${convId}/messages?limit=5`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const firstBody: any = await firstRes.json();
  const before = firstBody.messages[firstBody.messages.length - 1].created_at;
  const olderRes = await fetch(url(`/api/conversations/${convId}/messages?limit=5&before=${encodeURIComponent(before)}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(olderRes.status, 200);
  const olderBody: any = await olderRes.json();
  assert.ok(Array.isArray(olderBody.messages));
  assert.ok(olderBody.messages.length > 0);
});


test('route harness profile background', async () => {
  const res = await fetch(url('/api/profile/background'), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'ocean' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.profile_background_url, 'ocean');
});


test('route harness invite by phone number', async () => {
  const badRes = await fetch(url('/api/contacts/invite'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '70000001', base_url: 'http://example.com' }),
  });
  assert.equal(badRes.status, 400);
  const goodRes = await fetch(url('/api/contacts/invite'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '+26870000001', base_url: 'http://example.com' }),
  });
  assert.equal(goodRes.status, 200);
  const body: any = await goodRes.json();
  assert.ok(typeof body.invite_link === 'string' && body.invite_link.length > 0);
});

test('route harness profile qr code', async () => {
  const username = 'qruser_' + Date.now();
  await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', username }),
  });
  const res = await fetch(url('/api/contacts/qr?base_url=http://example.com'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const payload = String(body.payload);
  assert.ok(payload.startsWith('messengerpro://contact?'));
  const params = new URLSearchParams(payload.split('?')[1]);
  assert.equal(params.get('u'), username);
  assert.equal(params.get('p'), '+26870000000');
});

test('route harness personal qr scanner', async () => {
  const qrRes = await fetch(url('/api/contacts/qr?base_url=http://example.com'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const qrBody: any = await qrRes.json();
  const res = await fetch(url('/api/contacts/qr/scan'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ qr: qrBody.payload }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(body.found);
  assert.equal(body.user.id, 'u_test');
});

test('route harness contact availability', async () => {
  for (const state of ['available', 'busy', 'away', 'dnd', 'invisible']) {
    const putRes = await fetch(url('/api/presence'), {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ presence: state }),
    });
    assert.equal(putRes.status, 200);
    const res = await fetch(url('/api/presence'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body: any = await res.json();
    assert.equal(body.current.presence, state);
  }
  await fetch(url('/api/presence'), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ presence: 'available' }),
  });
});

test('route harness user activity indicator', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/chats/${convId}/activity`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ typing: true }),
  });
  const res1 = await fetch(url(`/api/chats/${convId}/activity`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body1: any = await res1.json();
  assert.ok(body1.indicator);
  const realNow = Date.now;
  Date.now = () => realNow() + 16000;
  try {
    const res2 = await fetch(url(`/api/chats/${convId}/activity`), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body2: any = await res2.json();
    assert.ok(!body2.indicator);
  } finally {
    Date.now = realNow;
  }
});

test('route harness contact list refresh', async () => {
  const res1 = await fetch(url('/api/contacts/refresh'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res1.status, 200);
  const body1: any = await res1.json();
  assert.ok(typeof body1.version === 'string');
  const res2 = await fetch(url('/api/contacts/refresh'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res2.status, 429);
});

test('route harness message persistence', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const bodyText = 'persisted ' + Date.now();
  const mRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: bodyText }),
  });
  const msgId = (await mRes.json()).message.id;
  const listRes = await fetch(url(`/api/conversations/${convId}/messages`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listBody: any = await listRes.json();
  assert.ok((listBody.messages || []).some((m: any) => m.id === msgId && m.body === bodyText));
});

test('route harness profile sharing', async () => {
  const res = await fetch(url('/api/contacts/invite'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '+26870000001', base_url: 'http://example.com' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(typeof body.profile_link === 'string' && body.profile_link.length > 0);
});

test('route harness invalid token handling', async () => {
  const res = await fetch(url('/api/presence'), {
    headers: { Authorization: 'Bearer not-a-real-token' },
  });
  assert.equal(res.status, 401);
});

test('route harness contact matching', async () => {
  const crypto = await import('node:crypto');
  const hash = crypto.createHash('sha256').update('mp:contact:v1:+26870000001').digest('hex');
  const res = await fetch(url('/api/contacts/match-hashes'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: [hash] }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.matches));
  assert.equal(body.matches[0].id, 'u_peer');
});

test('route harness profile link', async () => {
  const username = 'linkuser_' + Date.now();
  await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', username }),
  });
  const res = await fetch(url('/api/contacts/qr?base_url=http://example.com'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(body.profile_link.includes('example.com'));
  assert.ok(body.profile_link.includes(username));
});

test('route harness invite link', async () => {
  const username = 'linkuser_' + Date.now();
  await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Test User', username }),
  });
  const res = await fetch(url('/api/contacts/invite'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '+26870000001', base_url: 'http://example.com' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(body.invite_link.includes('example.com'));
  assert.ok(body.invite_link.includes(username));
});

test('route harness mutual contacts', async () => {
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, username, created_at, account_status, onboarding_completed, public_key, last_login_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('u_third', '+26870000002', 'Third User', 'third', new Date().toISOString(), 'active', 1, 'pk3', new Date().toISOString());

  db.prepare('INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, created_at) VALUES (?,?,?)')
    .run('u_test', 'u_third', new Date().toISOString());
  db.prepare('INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, created_at) VALUES (?,?,?)')
    .run('u_peer', 'u_third', new Date().toISOString());
  const res = await fetch(url('/api/contacts/mutual/u_peer'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.people));
  assert.ok(body.people.length > 0);
  assert.ok(body.people.some((p: any) => p.display_name === 'Third User' || p.username === 'third'));
});

test('route harness contact discovery', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, username, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run('u_stranger', '+26870000009', 'Stranger Person', 'stranger', 'user', 'active', 'pk9', 1, now, now);
  const cRes = await fetch(url('/api/contacts'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const cBody: any = await cRes.json();
  const contactIds = new Set((cBody.contacts || []).map((c: any) => c.contact_user_id));
  const res = await fetch(url('/api/users/discover?q=stranger'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.ok(Array.isArray(body.users));
  assert.ok(body.users.length > 0);
  for (const u of body.users) {
    assert.ok(!contactIds.has(u.id), 'discovered user should not already be a contact');
  }
});


test('route harness language selection', async () => {
  const patchRes = await fetch(url('/api/settings'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: 'es' }),
  });
  assert.equal(patchRes.status, 200);
  const res = await fetch(url('/api/settings'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body: any = await res.json();
  assert.equal(body.settings.language, 'es');
});

test('route harness low-data mode', async () => {
  const patchRes = await fetch(url('/api/settings'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ low_data_mode: true }),
  });
  assert.equal(patchRes.status, 200);
  const res = await fetch(url('/api/settings'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body: any = await res.json();
  assert.equal(body.settings.low_data_mode, true);
});

test('route harness device logout', async () => {
  const sid = 'dev_logout_sess';
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(sid, 'u_test', sid + '_hash', 'Dev', 'web', '127.0.0.1', future, new Date().toISOString());
  const { signAccessToken } = await import('../../server/authCrypto');
  const devToken = signAccessToken({ sub: 'u_test', sid, role: 'user' }, 900);
  const logoutRes = await fetch(url('/api/auth/logout'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${devToken}` },
  });
  assert.equal(logoutRes.status, 200);
  const afterRes = await fetch(url('/api/presence'), {
    headers: { Authorization: `Bearer ${devToken}` },
  });
  assert.equal(afterRes.status, 401);
});

test('route harness revoked token handling', async () => {
  const sid = 'revoked_sess';
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at, revoked_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(sid, 'u_test', sid + '_hash', 'Dev', 'web', '127.0.0.1', future, new Date().toISOString(), new Date().toISOString());
  const { signAccessToken } = await import('../../server/authCrypto');
  const revToken = signAccessToken({ sub: 'u_test', sid, role: 'user' }, 900);
  const res = await fetch(url('/api/presence'), {
    headers: { Authorization: `Bearer ${revToken}` },
  });
  assert.equal(res.status, 401);
});

test('route harness conversation muting', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  const muteRes = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ muted: true }),
  });
  assert.equal(muteRes.status, 200);
  const row: any = db.prepare('SELECT muted FROM conversation_members WHERE conversation_id = ? AND user_id = ?').get(convId, 'u_test');
  assert.equal(row.muted, 1);
});

test('route harness conversation unmuting', async () => {
  const cRes = await fetch(url('/api/conversations/direct'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ peerUserId: 'u_peer' }),
  });
  const convId = (await cRes.json()).conversationId;
  await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ muted: true }),
  });
  const unmuteRes = await fetch(url(`/api/conversations/${convId}`), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ muted: false }),
  });
  assert.equal(unmuteRes.status, 200);
  const row: any = db.prepare('SELECT muted FROM conversation_members WHERE conversation_id = ? AND user_id = ?').get(convId, 'u_test');
  assert.equal(row.muted, 0);
});

test('route harness suggested contacts', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('u_sugg', '+26879990001', 'Suggestion Target', 'user', 'active', 'pk9', 1, now, now);
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_sugg', 'group', 'Common Group', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_sugg', userId, 'owner', now, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_sugg', 'u_sugg', 'member', now, now);
  const res = await fetch(url('/api/contacts/suggested'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const found = body.suggestions.find((row: any) => row.user_id === 'u_sugg');
  assert.ok(found, 'shared-group user must be suggested');
  assert.equal(found.name, 'Suggestion Target');
  assert.equal(found.score, 3);
  assert.equal(found.reason, '1 group in common');
  // Someone with no shared group and no shared contact is not suggested.
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('u_lonely', '+26879990002', 'Lonely Person', 'user', 'active', 'pk10', 1, now, now);
  const res2 = await fetch(url('/api/contacts/suggested'), { headers: { Authorization: `Bearer ${token}` } });
  const body2: any = await res2.json();
  assert.equal(body2.suggestions.some((row: any) => row.user_id === 'u_lonely'), false);
});

test('route harness newer message loading', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_210', 'group', 'Paging check', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_210', userId, 'owner', now, now);
  const base = Date.now();
  const insert = db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)');
  insert.run('m_210_a', 'c_210', 'u_peer', 'older', 'text', new Date(base - 2000).toISOString());
  insert.run('m_210_b', 'c_210', 'u_peer', 'newer one', 'text', new Date(base - 1000).toISOString());
  insert.run('m_210_c', 'c_210', 'u_peer', 'newest one', 'text', new Date(base).toISOString());
  const res = await fetch(url('/api/chats/c_210/messages/after/m_210_a'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.deepEqual(body.messages.map((m: any) => m.id), ['m_210_b', 'm_210_c']);
  assert.equal(body.messages.some((m: any) => m.id === 'm_210_a'), false);
});

test('route harness birthday notifications', async () => {
  const today = new Date();
  const now = today.toISOString();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('u_bday', '+26879990003', 'Birthday Friend', 'user', 'active', 'pk11', 1, now, now);
  db.prepare('INSERT OR REPLACE INTO contacts (owner_id, contact_user_id, birthday, created_at) VALUES (?,?,?,?)')
    .run(userId, 'u_bday', `1990-${month}-${day}`, now);
  const res = await fetch(url('/api/birthdays/today'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.deepEqual(body.names, ['Birthday Friend']);
  assert.match(body.reminder, /birthday today/);
  const notifyRes = await fetch(url('/api/birthdays/notify'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(notifyRes.status, 200);
  const notifyBody: any = await notifyRes.json();
  assert.equal(notifyBody.notified, true);
  const row: any = db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND category = 'birthday'").get(userId);
  assert.ok(row.c >= 1, 'a birthday notification must be stored');
});

test('route harness contact invitation', async () => {
  const res = await fetch(url('/api/contacts/invite'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '+26870000001', base_url: 'https://messenger-pro-web.onrender.com' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.phone, '+26870000001');
  assert.match(body.invite_link, /^https:\/\/messenger-pro-web\.onrender\.com/);
  assert.match(body.profile_link, /^https:\/\/messenger-pro-web\.onrender\.com/);
});

test('route harness conversation export', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_299', 'group', 'Export check', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_299', userId, 'owner', now, now);
  db.prepare('INSERT INTO attachments (id, uploader_id, filename, mime_type, size_bytes, storage_path, sha256, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('a_299', userId, 'holiday.jpg', 'image/jpeg', 1234, '/tmp/holiday.jpg', 'sha299', now);
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, attachment_id, created_at) VALUES (?,?,?,?,?,?,?)')
    .run('m_299', 'c_299', userId, 'photo', 'image', 'a_299', now);
  const res = await fetch(url('/api/conversations/c_299/media/export'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.manifest.count, 1);
  assert.equal(body.files.length, 1);
  assert.equal(body.files[0].name, 'holiday.jpg');
  assert.match(body.files[0].url, /^\/api\/attachments\/a_299/);
});

test('route harness profile customization', async () => {
  const res = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Custom Name', bio: 'My new bio' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.user.display_name, 'Custom Name');
  const row: any = db.prepare('SELECT display_name, bio FROM users WHERE id = ?').get(userId);
  assert.equal(row.display_name, 'Custom Name');
  assert.equal(row.bio, 'My new bio');
});

test('route harness search by sender', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_293', 'group', 'Search check', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_293', userId, 'owner', now, now);
  const ins = db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)');
  ins.run('m_293_peer', 'c_293', 'u_peer', 'zebrasearch from peer', 'text', now);
  ins.run('m_293_me', 'c_293', userId, 'zebrasearch from me', 'text', now);
  const res = await fetch(url('/api/search?q=zebrasearch&senderId=u_peer'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const ids = body.messages.map((m: any) => m.id);
  assert.ok(ids.includes('m_293_peer'));
  assert.equal(ids.includes('m_293_me'), false);
  assert.equal(body.messages.every((m: any) => m.sender_id === 'u_peer'), true);
});

test('route harness search by date', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_294', 'group', 'Date check', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_294', userId, 'owner', now, now);
  const ins = db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)');
  ins.run('m_294_jan', 'c_294', 'u_peer', 'dateword january', 'text', '2026-01-10T10:00:00.000Z');
  ins.run('m_294_feb', 'c_294', 'u_peer', 'dateword february', 'text', '2026-02-10T10:00:00.000Z');
  const res = await fetch(url('/api/search?q=dateword&from=2026-01-01&to=2026-01-31'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const ids = body.messages.map((m: any) => m.id);
  assert.ok(ids.includes('m_294_jan'));
  assert.equal(ids.includes('m_294_feb'), false);
});

test('route harness message starring', async () => {
  const now = new Date().toISOString();
  const ins = db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)');
  ins.run('m_238', 'c_294', 'u_peer', 'star me', 'text', now);
  const res = await fetch(url('/api/messages/m_238/star'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ starred: true }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.starred, true);
  const row: any = db.prepare('SELECT is_starred FROM message_stars WHERE user_id = ? AND message_id = ?').get(userId, 'm_238');
  assert.equal(row.is_starred, 1);
});

test('route harness starred messages list', async () => {
  const res = await fetch(url('/api/messages/starred'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const ids = body.messages.map((m: any) => m.id);
  assert.ok(ids.includes('m_238'), 'starred message must be listed');
});

test('route harness poll voting', async () => {
  const now = new Date().toISOString();
  const poll = { question: 'Lunch?', closed: false, options: [{ id: 'o1', label: 'Rice', votes: [] }, { id: 'o2', label: 'Pap', votes: [] }] };
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, metadata_json, created_at) VALUES (?,?,?,?,?,?,?)')
    .run('m_548', 'c_294', 'u_peer', 'Lunch?', 'poll', JSON.stringify({ poll }), now);
  const res = await fetch(url('/api/messages/m_548/poll-vote'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ optionId: 'o1' }),
  });
  assert.equal(res.status, 200);
  const row: any = db.prepare('SELECT metadata_json FROM messages WHERE id = ?').get('m_548');
  const saved = JSON.parse(row.metadata_json).poll;
  assert.deepEqual(saved.options.find((o: any) => o.id === 'o1').votes, [userId]);
  assert.deepEqual(saved.options.find((o: any) => o.id === 'o2').votes, []);
});

test('route harness poll results', async () => {
  // Switch the vote to the other option: the results move with it.
  const res = await fetch(url('/api/messages/m_548/poll-vote'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ optionId: 'o2' }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.deepEqual(body.poll.options.find((o: any) => o.id === 'o1').votes, []);
  assert.deepEqual(body.poll.options.find((o: any) => o.id === 'o2').votes, [userId]);
  assert.equal(body.poll.question, 'Lunch?');
});

test('route harness report message', async () => {
  const res = await fetch(url('/api/reports'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_type: 'message', target_id: 'm_238', reason: 'Bad message' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  const row: any = db.prepare('SELECT target_type, target_id, reason, reporter_id FROM abuse_reports WHERE id = ?').get(body.id);
  assert.equal(row.target_type, 'message');
  assert.equal(row.target_id, 'm_238');
});

test('route harness report user', async () => {
  const res = await fetch(url('/api/reports'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_type: 'user', target_id: 'u_peer', reason: 'Rude person' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  const row: any = db.prepare('SELECT target_type, target_id, reason FROM abuse_reports WHERE id = ?').get(body.id);
  assert.equal(row.target_type, 'user');
  assert.equal(row.target_id, 'u_peer');
  // Reporting a target that does not exist is refused.
  const bad = await fetch(url('/api/reports'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_type: 'user', target_id: 'u_nobody', reason: 'Test' }),
  });
  assert.equal(bad.status, 404);
});

test('route harness message reactions', async () => {
  const res = await fetch(url('/api/messages/m_238/react'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ emoji: '👍' }),
  });
  assert.equal(res.status, 200);
  const row: any = db.prepare('SELECT emoji FROM message_reactions WHERE message_id = ? AND user_id = ?').get('m_238', userId);
  assert.equal(row.emoji, '👍');
});

test('route harness reaction removal', async () => {
  const res = await fetch(url('/api/messages/m_238/react'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ emoji: '👍' }),
  });
  assert.equal(res.status, 200);
  const row: any = db.prepare('SELECT COUNT(*) AS c FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').get('m_238', userId, '👍');
  assert.equal(row.c, 0);
});

test('route harness scheduled messages', async () => {
  const when = new Date(Date.now() + 3600_000).toISOString();
  const send = await fetch(url('/api/conversations/c_294/messages'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'later message', scheduled_for: when }),
  });
  assert.ok(send.status === 200 || send.status === 201, `send status ${send.status}`);
  const sent: any = await send.json();
  const id = sent.message.id;
  const list = await fetch(url('/api/messages/scheduled'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(list.status, 200);
  const body: any = await list.json();
  const found = body.messages.find((m: any) => m.id === id);
  assert.ok(found, 'scheduled message must be listed');
  assert.equal(found.scheduled_for, when);
  // A scheduled message is not in the chat yet.
  const chat = await fetch(url('/api/conversations/c_294/messages?limit=50'), { headers: { Authorization: `Bearer ${token}` } });
  const chatBody: any = await chat.json();
  assert.equal(chatBody.messages.some((m: any) => m.id === id), false);
  // Keep the id for the cancellation test.
  (globalThis as any).__schedId = id;
});

test('route harness message scheduling cancellation', async () => {
  const id = (globalThis as any).__schedId as string;
  assert.ok(id, 'scheduled message id needed');
  const res = await fetch(url(`/api/messages/scheduled/${id}`), { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const row: any = db.prepare('SELECT COUNT(*) AS c FROM messages WHERE id = ?').get(id);
  assert.equal(row.c, 0);
  const list = await fetch(url('/api/messages/scheduled'), { headers: { Authorization: `Bearer ${token}` } });
  const body: any = await list.json();
  assert.equal(body.messages.some((m: any) => m.id === id), false);
});

test('route harness report group', async () => {
  const res = await fetch(url('/api/reports'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_type: 'group', target_id: 'c_294', reason: 'Spam group' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  const row: any = db.prepare('SELECT target_type, target_id FROM abuse_reports WHERE id = ?').get(body.id);
  assert.equal(row.target_type, 'group');
  assert.equal(row.target_id, 'c_294');
});

test('route harness report community', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO communities (id, name, owner_id, created_at) VALUES (?,?,?,?)').run('comm_54', 'Report Check', userId, now);
  const res = await fetch(url('/api/reports'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_type: 'community', target_id: 'comm_54', reason: 'Bad community' }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  const row: any = db.prepare('SELECT target_type, target_id FROM abuse_reports WHERE id = ?').get(body.id);
  assert.equal(row.target_type, 'community');
  assert.equal(row.target_id, 'comm_54');
});

test('route harness search by keyword', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_295', 'group', 'Keyword check', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_295', userId, 'owner', now, now);
  const ins = db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)');
  ins.run('m_295_hit', 'c_295', 'u_peer', 'kiwifruitkeyword in this one', 'text', now);
  ins.run('m_295_miss', 'c_295', 'u_peer', 'bananas only here', 'text', now);
  const res = await fetch(url('/api/search?q=kiwifruitkeyword'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const ids = body.messages.map((m: any) => m.id);
  assert.ok(ids.includes('m_295_hit'), 'message with the keyword must be found');
  assert.equal(ids.includes('m_295_miss'), false, 'message without the keyword must not be found');
});

test('route harness conversation integrity digest', async () => {
  const res = await fetch(url('/api/chats/c_295/integrity'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const rows = db.prepare('SELECT id FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all('c_295') as Array<{ id: string }>;
  assert.equal(body.count, rows.length);
  assert.equal(body.digest, conversationDigest(rows.map((r) => r.id)));
});

test('route harness account data export', async () => {
  const res = await fetch(url('/api/auth/export'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.account.id, userId);
  assert.ok(body.settings && typeof body.settings === 'object', 'settings included');
  assert.ok(Array.isArray(body.contacts) && body.contacts.length >= 1, 'contacts included');
  assert.ok(Array.isArray(body.messages) && body.messages.length >= 1, 'messages included');
  assert.ok(body.exportedAt, 'export has a timestamp');
});

test('route harness consent stored with time', async () => {
  const put = await fetch(url('/api/account/consent'), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ terms: true, privacy: true }),
  });
  assert.equal(put.status, 200);
  const putBody: any = await put.json();
  assert.equal(putBody.consent.terms, true);
  assert.equal(putBody.consent.privacy, true);
  assert.ok(putBody.consent.accepted_at, 'accepted_at is set');
  const row: any = db.prepare('SELECT consent_json FROM users WHERE id = ?').get(userId);
  const saved = JSON.parse(row.consent_json);
  assert.equal(saved.terms, true);
  assert.equal(saved.privacy, true);
  assert.ok(saved.accepted_at, 'time stored in the database');
});

test('route harness consent needs both terms and privacy', async () => {
  const one = await fetch(url('/api/account/consent'), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ terms: true, privacy: false }),
  });
  assert.equal(one.status, 200);
  const oneBody: any = await one.json();
  assert.equal(oneBody.complete, false, 'terms alone is not complete');
  const both = await fetch(url('/api/account/consent'), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ terms: true, privacy: true }),
  });
  const bothBody: any = await both.json();
  assert.equal(bothBody.complete, true, 'both accepted is complete');
  assert.ok(bothBody.consent.accepted_at, 'acceptance time kept');
});

test('route harness onboarding five steps and completed flag', async () => {
  db.prepare('UPDATE users SET onboarding_completed = 0 WHERE id = ?').run(userId);
  const before = await fetch(url('/api/account/onboarding?step=contacts'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(before.status, 200);
  const beforeBody: any = await before.json();
  assert.deepEqual(beforeBody.steps, ['phone', 'profile', 'privacy', 'notifications', 'contacts']);
  assert.equal(beforeBody.completed, false);
  const save = await fetch(url('/api/auth/profile'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: 'Custom Name', onboarding_completed: true }),
  });
  assert.equal(save.status, 200);
  const after = await fetch(url('/api/account/onboarding?step=contacts'), { headers: { Authorization: `Bearer ${token}` } });
  const afterBody: any = await after.json();
  assert.equal(afterBody.completed, true);
  const row: any = db.prepare('SELECT onboarding_completed FROM users WHERE id = ?').get(userId);
  assert.equal(row.onboarding_completed, 1);
});

test('route harness contact sync adds and updates in one request', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO users (id, phone_e164, display_name, username, role, account_status, public_key, onboarding_completed, created_at, last_login_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run('u_sync', '+26879990004', 'Sync Pal', 'syncpal', 'user', 'active', 'pk_sync', 1, now, now);
  db.prepare('INSERT OR IGNORE INTO contacts (owner_id, contact_user_id, created_at) VALUES (?,?,?)').run(userId, 'u_peer', now);
  const res = await fetch(url('/api/contacts/sync'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contacts: [
      { contact_user_id: 'u_sync', local_alias: 'New Pal', category: 'friend' },
      { contact_user_id: 'u_peer', is_favorite: 1, category: 'friend' },
    ] }),
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const added = body.results.find((r: any) => r.id === 'u_sync');
  const updated = body.results.find((r: any) => r.id === 'u_peer');
  assert.equal(added.action, 'added');
  assert.equal(updated.action, 'updated');
  const newRow: any = db.prepare('SELECT local_alias, category FROM contacts WHERE owner_id = ? AND contact_user_id = ?').get(userId, 'u_sync');
  assert.equal(newRow.local_alias, 'New Pal');
  assert.equal(newRow.category, 'friend');
  const updRow: any = db.prepare('SELECT is_favorite FROM contacts WHERE owner_id = ? AND contact_user_id = ?').get(userId, 'u_peer');
  assert.equal(updRow.is_favorite, 1);
});

test('route harness message bookmarking', async () => {
  const save = await fetch(url('/api/saved'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageId: 'm_238', note: 'Keep this' }),
  });
  assert.equal(save.status, 201);
  const saved: any = await save.json();
  assert.equal(saved.saved, true);
  const list = await fetch(url('/api/saved'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(list.status, 200);
  const body: any = await list.json();
  const item = body.items.find((it: any) => it.message_id === 'm_238');
  assert.ok(item, 'bookmarked message must be listed');
  assert.equal(item.id, saved.id);
});

test('route harness plain text copy removes marks', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)')
    .run('m_242', 'c_294', 'u_peer', '**bold** and __under__ plain', 'text', now);
  const res = await fetch(url('/api/messages/m_242/text'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.text, 'bold and under plain');
  assert.equal(body.selectable, true);
});

test('route harness message forwarding copies to target chat', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO conversations (id, type, title, created_by, created_at) VALUES (?,?,?,?,?)')
    .run('c_fwd', 'group', 'Forward target', userId, now);
  db.prepare('INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?,?,?,?,?)')
    .run('c_fwd', userId, 'owner', now, now);
  const res = await fetch(url('/api/messages/forward'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messageIds: ['m_294_jan'], targetConversationIds: ['c_fwd'] }),
  });
  assert.equal(res.status, 201);
  const body: any = await res.json();
  assert.equal(body.forwardedCount, 1);
  const row: any = db.prepare('SELECT sender_id, body, forwarded_from_id FROM messages WHERE conversation_id = ? AND forwarded_from_id = ?').get('c_fwd', 'm_294_jan');
  assert.ok(row, 'forwarded copy is in the target chat');
  assert.equal(row.sender_id, userId);
  assert.equal(row.body, 'dateword january');
});

test('route harness search inside one conversation and open it', async () => {
  const now = new Date().toISOString();
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)')
    .run('m_292_a', 'c_294', 'u_peer', 'uniqueneedle inside this chat', 'text', now);
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, msg_type, created_at) VALUES (?,?,?,?,?,?)')
    .run('m_292_b', 'c_295', 'u_peer', 'uniqueneedle in another chat', 'text', now);
  const res = await fetch(url('/api/conversations/c_294/messages/search?q=uniqueneedle'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  const ids = body.messages.map((m: any) => m.id);
  assert.ok(ids.includes('m_292_a'), 'match in this chat is found');
  assert.equal(ids.includes('m_292_b'), false, 'match in another chat is not returned');
  const open = await fetch(url('/api/conversations/c_294/messages?focus=m_292_a&limit=40'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(open.status, 200);
  const openBody: any = await open.json();
  assert.ok(openBody.messages.some((m: any) => m.id === 'm_292_a'), 'matched message is opened in the chat window');
});

test('route harness username on account summary', async () => {
  const patch = await fetch(url('/api/account/username'), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'siphouser' }),
  });
  assert.equal(patch.status, 200);
  const res = await fetch(url('/api/account/summary'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.summary.username, 'siphouser');
});

test('route harness logout all revokes sessions', async () => {
  // re-create a fresh session so prior revocations do not block this test
  const now = new Date().toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, refresh_token_hash, device_name, device_os, ip_addr, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run('s_logout', userId, 'hash3', 'LogoutDev', 'web', '127.0.0.1', future, now);
  const logoutToken = signAccessToken({ sub: userId, sid: 's_logout', role: 'user' }, 900);
  const res = await fetch(url('/api/auth/logout-all'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${logoutToken}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const row: any = db.prepare('SELECT revoked_at FROM sessions WHERE id = ?').get('s_logout');
  assert.ok(row.revoked_at, 'session must be revoked');
});

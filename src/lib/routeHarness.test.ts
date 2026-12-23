import { mock, before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { signAccessToken } from '../../server/authCrypto.js';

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
      `);
    },
    seedIfEmpty: () => {},
    newId: (p: string) => `${p}_${++counter}`,
    UPLOAD_DIR: '/tmp',
    DATA_DIR: '/tmp',
  }
});

const { app } = await import('../../server.js');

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
    server = app.listen(0, '127.0.0.1', () => {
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
  assert.equal(body.userCount, 1);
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

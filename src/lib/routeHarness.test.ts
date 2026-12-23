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
          role TEXT NOT NULL DEFAULT 'user',
          account_status TEXT NOT NULL DEFAULT 'active',
          suspended INTEGER NOT NULL DEFAULT 0,
          totp_secret TEXT,
          totp_enabled INTEGER NOT NULL DEFAULT 0,
          recovery_codes_hash_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          last_login_at TEXT NOT NULL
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
  db.prepare('INSERT INTO users (id, phone_e164, role, account_status, created_at, last_login_at) VALUES (?,?,?,?,?,?)')
    .run(userId, '+26870000000', 'user', 'active', now, now);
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

test('route harness logout all revokes sessions', async () => {
  const res = await fetch(url('/api/auth/logout-all'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 200);
  const body: any = await res.json();
  assert.equal(body.ok, true);
  const row: any = db.prepare('SELECT revoked_at FROM sessions WHERE id = ?').get(sessionId);
  assert.ok(row.revoked_at, 'session must be revoked');
});

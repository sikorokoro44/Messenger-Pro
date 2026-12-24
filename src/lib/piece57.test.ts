import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import * as Account from './account';
import { passesOriginalImage } from './imageCompression';
import { conversationCacheKey, messageCacheKey, readCachedJson, writeCachedJson } from './offlineCache';
import { getAccessToken, setAccessToken } from './api';
import { moderationRisk } from './moderation';
import { copyToClipboard } from './profilePhoto';
import { syncSupabaseProfileUpdate } from '../../server/supabase';

test('Piece 57: account data version migrates older stored shapes', () => {
  assert.equal(Account.ACCOUNT_DATA_VERSION, 2);
  const migrated = Account.migrateAccountData({ id: 'u1', username: 'sipho', version: 1 });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.account.id, 'u1');
  assert.equal(migrated.account.username, 'sipho');
  assert.equal('version' in migrated.account, false, 'version lives on the envelope, not the account');
  const fromString = Account.migrateAccountData('{"id":"u2","version":0}');
  assert.equal(fromString.version, 2);
  assert.equal(fromString.account.id, 'u2');
  const current = Account.migrateAccountData({ version: 2, account: { id: 'u3' } });
  assert.equal(current.version, 2);
  assert.equal(current.account.id, 'u3');
  assert.deepEqual(Account.migrateAccountData(null), { version: 2, account: {} });
});

test('Piece 57: profile update mirrors to Supabase in the same save', async () => {
  let captured: any = null;
  const stub = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      captured = { method: req.method, url: req.url, headers: req.headers, body: JSON.parse(body || '{}') };
      res.statusCode = 204;
      res.end();
    });
  });
  await new Promise<void>((resolve) => stub.listen(0, '127.0.0.1', resolve));
  const port = (stub.address() as { port: number }).port;
  try {
    const res = await syncSupabaseProfileUpdate(
      { supabaseUserId: 'su_57', username: 'sipho', displayName: 'Sipho', bio: 'hello' },
      { SUPABASE_URL: `http://127.0.0.1:${port}`, SUPABASE_ANON_KEY: 'anon-test-key', SUPABASE_SERVICE_ROLE_KEY: 'service-test-key' }
    );
    assert.equal(res.synced, true);
    assert.equal(captured.method, 'PATCH');
    assert.match(captured.url, /\/rest\/v1\/profiles\?id=eq\.su_57/);
    assert.equal(captured.headers.apikey, 'service-test-key');
    assert.equal(captured.body.display_name, 'Sipho');
    assert.equal(captured.body.username, 'sipho');
    assert.equal(captured.body.bio, 'hello');
    assert.equal('username_lower' in captured.body, false);
  } finally {
    await new Promise<void>((resolve) => stub.close(() => resolve()));
  }
  const server = fs.readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
  const start = server.indexOf("app.post('/api/auth/profile'");
  const end = server.indexOf("app.post('/api/auth/totp/setup'", start);
  const route = server.slice(start, end);
  const localUpdate = route.indexOf('UPDATE users');
  const mirror = route.indexOf('await syncSupabaseProfileUpdate');
  const response = route.indexOf('res.json({ user: formatUserRow(updated) })');
  assert.ok(localUpdate > 0 && mirror > localUpdate, 'mirror runs after the local write');
  assert.ok(response > mirror, 'mirror finishes before the save responds');
});

test('Piece 57: all sign in methods go through one session layer', () => {
  const server = fs.readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
  assert.equal((server.match(/INSERT INTO sessions/g) || []).length, 1, 'only one place inserts sessions');
  assert.ok((server.match(/issueSessionAndTokens\(/g) || []).length >= 5);
  for (const route of [
    "app.post('/api/auth/otp/verify'",
    "app.post('/api/auth/registration/verify'",
    "app.post('/api/auth/login/passkey'",
    "app.post('/api/auth/device-approvals/:id/consume'",
    "app.post('/api/auth/recovery/verify'",
  ]) {
    const start = server.indexOf(route);
    assert.ok(start > 0, route + ' exists');
    const next = server.indexOf('\napp.', start + 10);
    const block = server.slice(start, next < 0 ? undefined : next);
    assert.match(block, /issueSessionAndTokens\(/, route + ' must use the one session layer');
  }
});

test('Piece 57: tokens stay hashed in the session and the access token stays in memory', () => {
  setAccessToken('tok_mem_57');
  assert.equal(getAccessToken(), 'tok_mem_57');
  setAccessToken(null);
  assert.equal(getAccessToken(), null);
  const api = fs.readFileSync(new URL('./api.ts', import.meta.url), 'utf8');
  assert.match(api, /let accessTokenMemory: string \| null = null/);
  assert.doesNotMatch(api, /localStorage[^\n]*(accessToken|refresh)/);
  assert.match(api, /credentials: 'include'/);
  assert.doesNotMatch(api, /refreshToken/);
  const server = fs.readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
  const start = server.indexOf('function issueSessionAndTokens');
  const end = server.indexOf('function generateInternalUsername', start);
  const block = server.slice(start, end);
  assert.match(block, /refresh_token_hash/);
  assert.match(block, /hashSha256\(rawRefresh\)/);
  assert.match(block, /HttpOnly/);
  assert.match(block, /signAccessToken/);
});

test('Piece 57: offline cache restores conversations and messages then refreshes', () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
  };
  assert.equal(conversationCacheKey('u1'), 'mp_conversation_cache_u1');
  assert.equal(messageCacheKey('u1', 'c1'), 'mp_message_cache_u1_c1');
  writeCachedJson(conversationCacheKey('u1'), [{ id: 'c1' }]);
  assert.deepEqual(readCachedJson(conversationCacheKey('u1')), [{ id: 'c1' }]);
  writeCachedJson(messageCacheKey('u1', 'c1'), [{ id: 'm1', body: 'hi' }]);
  assert.deepEqual(readCachedJson(messageCacheKey('u1', 'c1')), [{ id: 'm1', body: 'hi' }]);
  store.set('bad', '{bad');
  assert.equal(readCachedJson('bad'), null);
  const chats = fs.readFileSync(new URL('../components/ChatsWorkspace.tsx', import.meta.url), 'utf8');
  assert.match(chats, /readCachedJson<MessageRecord\[\]>\(messageCacheKey/);
  assert.match(chats, /writeCachedJson\(messageCacheKey/);
  assert.match(chats, /setIsOffline\(!isBrowserOnline\(\)\)/);
  const app = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /readCachedJson<ConversationSummary\[\]>\(conversationCacheKey/);
  assert.match(app, /writeCachedJson\(conversationCacheKey/);
});

test('Piece 57: reported text gets a moderation risk score before a moderator reads it', () => {
  const risky = moderationRisk('You are a winner! Click https://bit.ly/prize urgent');
  assert.equal(risky.level, 'high');
  assert.ok(risky.score >= 60);
  assert.ok(risky.reasons.includes('link') && risky.reasons.includes('scam words'));
  const abuse = moderationRisk('I will kill you idiot');
  assert.ok(abuse.score >= 35 && abuse.reasons.includes('abuse'));
  const calm = moderationRisk('The shop opens at nine');
  assert.equal(calm.level, 'low');
  assert.equal(calm.score, 0);
  assert.ok(moderationRisk('spam buy now click here').score >= 20);
  const server = fs.readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
  const start = server.indexOf("app.get('/api/admin/overview'");
  const block = server.slice(start, server.indexOf("app.patch('/api/admin/users/:id/suspend'", start));
  assert.match(block, /report\.moderation_risk = moderationRisk\(report\.reason\)/);
});

test('Piece 57: database service key stays on the server and browser roles are locked out', () => {
  const walk = (dir: URL): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      if (entry.isDirectory()) out.push(...walk(child));
      else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) out.push(child.pathname);
    }
    return out;
  };
  for (const file of walk(new URL('../', import.meta.url))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.equal(source.includes('SUPABASE_SERVICE_ROLE_KEY'), false, `${file} must not reference the service role key`);
  }
  const supabase = fs.readFileSync(new URL('../../server/supabase.ts', import.meta.url), 'utf8');
  assert.match(supabase, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(supabase, /getServiceConfig/);
  const rls = fs.readFileSync(new URL('../../supabase/migrations/202612040011_mp_durable_rls.sql', import.meta.url), 'utf8');
  assert.match(rls, /ENABLE ROW LEVEL SECURITY/);
  assert.match(rls, /REVOKE ALL ON TABLE public\.%I FROM anon, authenticated/);
  assert.match(rls, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.%I TO service_role/);
});

test('Piece 57: copy message copies the displayed text to the clipboard', async () => {
  const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const oldWindow = (globalThis as any).window;
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (text: string) => { copied = text; } } },
  });
  (globalThis as any).window = { isSecureContext: true };
  try {
    const ok = await copyToClipboard('hello **world**');
    assert.equal(ok, true);
    assert.equal(copied, 'hello **world**');
  } finally {
    if (navDescriptor) Object.defineProperty(globalThis, 'navigator', navDescriptor);
    else delete (globalThis as any).navigator;
    (globalThis as any).window = oldWindow;
  }
  const chats = fs.readFileSync(new URL('../components/ChatsWorkspace.tsx', import.meta.url), 'utf8');
  assert.match(chats, /copyToClipboard\(displayBody\)/);
  assert.match(chats, /Copy message text/);
});

test('Piece 57: image editor offers Original quality and sends the original file unchanged', () => {
  assert.equal(passesOriginalImage('original', 0, 'original'), true);
  assert.equal(passesOriginalImage('Original', 360, 'original'), true);
  assert.equal(passesOriginalImage('original', 90, 'original'), false, 'a rotated image is rendered');
  assert.equal(passesOriginalImage('original', 0, 'square'), false, 'a cropped image is rendered');
  assert.equal(passesOriginalImage('standard', 0, 'original'), false);
  const modal = fs.readFileSync(new URL('../components/ImageEditorModal.tsx', import.meta.url), 'utf8');
  assert.match(modal, /passesOriginalImage\(quality, rotation, aspect\)/);
  assert.match(modal, /onConfirm\(file, viewOnce\)/);
  assert.match(modal, /id: 'original', label: t\("Original"\)/);
  assert.match(modal, /Compression Quality/);
});

test('Piece 57: delete confirmation, highlight, camera, full screen, image save, polls and chat delete UI', () => {
  const chats = fs.readFileSync(new URL('../components/ChatsWorkspace.tsx', import.meta.url), 'utf8');
  // Delete message confirmation dialog with both scopes.
  assert.match(chats, /aria-label=\{t\("Confirm delete"\)\}/);
  assert.match(chats, /deleteTarget\.scope === 'me' \? t\('Delete message for you\?'\) : t\('Delete message for everyone\?'\)/);
  assert.match(chats, /setDeleteTarget\(\{ message: deleteChoiceMsg, scope: 'me' \}\)/);
  assert.match(chats, /setDeleteTarget\(\{ message: deleteChoiceMsg, scope: 'everyone' \}\)/);
  assert.match(chats, /onClick=\{\(\) => void confirmDeleteMessage\(\)\}/);
  // Search highlight and focus.
  assert.match(chats, /isHighlightedMessage\(m\.id, highlightedMessageId\) \? 'ring-2/);
  assert.match(chats, /const focusQuery = focusId \? `&focus=\$\{encodeURIComponent\(focusId\)\}`/);
  assert.match(chats, /setHighlightedMessageId\(/);
  // Camera capture and video recording source for the chat.
  assert.match(chats, /ref=\{cameraInputRef\}/);
  assert.match(chats, /accept="image\/\*,video\/\*"/);
  assert.match(chats, /capture="environment"/);
  assert.match(chats, /aria-label=\{t\("Take a photo or video"\)\}/);
  assert.match(chats, /cameraInputRef\.current\?\.click\(\)/);
  // Video full screen and poster.
  assert.match(chats, /video\.requestFullscreen\?\.\(\)/);
  assert.match(chats, /document\.exitFullscreen\(\)/);
  assert.match(chats, /t\('Full screen'\)/);
  assert.match(chats, /poster=\{\(m\.attachment as \{ poster_url\?: string \}\)\.poster_url\}/);
  // Image save link.
  assert.match(chats, /href=\{m\.attachment\.download_url\}\s+download=\{m\.attachment\.filename\}/);
  assert.match(chats, /aria-label=\{t\('Save image'\)\}/);
  // Polls: create, vote and percentage results.
  assert.match(chats, /msg_type: 'poll'/);
  assert.match(chats, /metadata: \{ poll: \{ question: pollQuestion\.trim\(\), closed: false, options: opts \} \}/);
  assert.match(chats, /\/api\/messages\/\$\{m\.id\}\/poll-vote/);
  assert.match(chats, /Math\.round\(\(opt\.votes\.length \/ totalVotes\) \* 100\)/);
  assert.match(chats, /\{pct\}%/);
  // Chat deletion confirmation step.
  assert.match(chats, /threadConfirm === 'delete'/);
  assert.match(chats, /await apiFetch\(`\/api\/conversations\/\$\{activeConv\.id\}`, \{ method: 'DELETE' \}\)/);
  assert.match(chats, /onClick=\{\(\) => void deleteConversation\(\)\}/);
  assert.match(chats, /Delete this chat from your list\?/);
});

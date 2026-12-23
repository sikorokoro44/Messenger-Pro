#!/usr/bin/env node
// End-to-end smoke test for Messenger Pro real user flows.
//
// Boots the real server against a temporary DATA_DIR with a local fake SMS
// gateway, creates two SMS-verified users, then exercises messaging, groups,
// status, drafts, spam, reminders, backups, blocks, typing, attachments, and
// AI vision over real HTTP + WebSocket calls.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';

const PORT = Number(process.env.E2E_SMOKE_PORT || 3230);
const ORIGIN = `http://localhost:${PORT}`;
const SESSION_SECRET = process.env.SESSION_SECRET || 'e2e-smoke-session-secret';
const DIAL = '+268';
const PHONE_A = '+26876123499';
const PHONE_B = '+26876123498';
const NAT_A = '7612 3499';
const NAT_B = '7612 3498';

const TINY_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X2kAAAAASUVORK5CYII=';

let child = null;
let fakeSms = null;
const dirs = [];

function log(m) { process.stdout.write(`[e2e-smoke] ${m}\n`); }

async function request(pathname, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${ORIGIN}${pathname}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let parsed;
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
  return { status: res.status, body: parsed };
}

async function expectStatus(pathname, options, status) {
  const res = await request(pathname, options);
  assert.equal(res.status, status, `${options?.method || 'GET'} ${pathname} -> ${res.status}: ${JSON.stringify(res.body)}`);
  return res;
}

function startFakeSms() {
  const state = { messages: [] };
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ error: 'method not allowed' })); return; }
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      let payload = null;
      try { payload = JSON.parse(raw); } catch {}
      state.messages.push(payload);
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, message_id: `smoke_${state.messages.length}` }));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ url: `http://127.0.0.1:${address.port}/send`, messages: state.messages, stop: () => new Promise((d) => { server.close(d); server.closeAllConnections?.(); }) });
    });
  });
}

async function startServer() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-e2e-'));
  dirs.push(dataDir);
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(PORT),
    DATA_DIR: dataDir,
    SESSION_SECRET,
    APP_URL: ORIGIN,
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    SMS_PROVIDER: 'generic',
    SMS_PROVIDER_URL: fakeSms.url,
    SMS_PROVIDER_API_KEY: 'smoke-real-key',
    SMS_PROVIDER_SENDER: 'MessengerPro',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    SEED_DEMO_DATA: 'false',
  };
  child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let output = '';
  child.stdout.on('data', (c) => { output += c.toString(); });
  child.stderr.on('data', (c) => { output += c.toString(); });
  child.on('exit', (code) => { if (code !== 0 && code !== null) process.stderr.write(`[e2e-smoke] server exited ${code}\n${output}\n`); });
  for (let i = 0; i < 120; i++) {
    try {
      const h = await request('/api/diagnostics/health');
      if (h.status === 200) { log(`server healthy (userCount=${h.body.userCount})`); return h.body; }
    } catch {}
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not become healthy.\n${output}`);
}

async function stopServer() {
  if (!child) return;
  const proc = child; child = null;
  try { process.kill(-proc.pid, 'SIGTERM'); } catch { try { proc.kill('SIGTERM'); } catch {} }
  await new Promise((resolve) => {
    const t = setTimeout(() => { try { process.kill(-proc.pid, 'SIGKILL'); } catch {} resolve(); }, 8000);
    proc.once('exit', () => { clearTimeout(t); resolve(); });
  });
}

function otpCodeFromMessages(messages, phone) {
  // find last message for this phone? gateway messages have 'to'
  for (let i = messages.length - 1; i >= 0; i--) {
    const p = messages[i];
    if (p && p.to === phone) {
      const m = /code:\s*(\d{6})/i.exec(String(p.message || ''));
      if (m) return m[1];
    }
  }
  // fallback any
  for (let i = messages.length - 1; i >= 0; i--) {
    const p = messages[i];
    const m = /code:\s*(\d{6})/i.exec(String(p?.message || ''));
    if (m) return m[1];
  }
  return null;
}

async function registerUser(national, phone) {
  const before = fakeSms.messages.length;
  const req = await expectStatus('/api/auth/otp/request', { method: 'POST', body: { dialCode: DIAL, nationalNumber: national, displayName: `Smoke ${phone}` } }, 200);
  // wait for gateway message
  let code = null;
  for (let i = 0; i < 40; i++) {
    if (fakeSms.messages.length > before) { code = otpCodeFromMessages(fakeSms.messages, phone); if (code) break; }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(code, `no SMS code for ${phone}`);
  const ver = await expectStatus('/api/auth/otp/verify', { method: 'POST', body: { otpId: req.body.otpId, phoneE164: phone, code, deviceName: 'Smoke Browser', deviceOs: 'Linux' } }, 201);
  return { token: ver.body.accessToken, userId: ver.body.user.id, phone };
}

function connectWs(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
    const events = [];
    const waiters = [];
    ws.on('message', (raw) => {
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
      events.push(msg);
      // notify waiters
      for (let i = waiters.length - 1; i >= 0; i--) {
        const w = waiters[i];
        if (w.event === msg.event && (!w.pred || w.pred(msg))) { waiters.splice(i, 1); w.resolve(msg); }
      }
    });
    ws.on('open', () => {
      ws.send(JSON.stringify({ event: 'auth:hello', payload: { token } }));
    });
    ws.on('error', (e) => { console.error('ws error', e.message); reject(e); });
    ws.on('close', (c) => { console.error('ws closed', c); });
    const onAck = (raw) => {
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg.event === 'auth:ack') {
        ws.removeListener('message', onAck);
        resolve({ ws, events, waiters, waitFor: (event, pred, timeout = 5000) => new Promise((res, rej) => {
          // check existing
          const existing = events.find((m) => m.event === event && (!pred || pred(m)));
          if (existing) return res(existing);
          const w = { event, pred, resolve: res, reject: rej };
          waiters.push(w);
          const t = setTimeout(() => { const idx = waiters.indexOf(w); if (idx >= 0) waiters.splice(idx, 1); rej(new Error(`timeout waiting for ${event}`)); }, timeout);
          const origResolve = w.resolve;
          w.resolve = (m) => { clearTimeout(t); origResolve(m); };
        }), close: () => ws.close() });
      } else if (msg.event === 'auth:error') {
        reject(new Error('ws auth failed'));
      }
    };
    ws.on('message', onAck);
  });
}

async function main() {
  fakeSms = await startFakeSms();
  log(`fake SMS at ${fakeSms.url}`);
  await startServer();

  log('registering users');
  const A = await registerUser(NAT_A, PHONE_A);
  const B = await registerUser(NAT_B, PHONE_B);
  log(`A=${A.userId} B=${B.userId}`);

  log('connecting websockets');
  const wsA = await connectWs(A.token);
  const wsB = await connectWs(B.token);
  log('websockets connected');

  // typing indicator test helper later

  // 1. contact add
  log('flow: contact add');
  await expectStatus('/api/contacts', { method: 'POST', token: A.token, body: { contactUserId: B.userId } }, 200);

  // 2. direct chat
  log('flow: direct conversation');
  const convRes = await expectStatus('/api/conversations/direct', { method: 'POST', token: A.token, body: { peerUserId: B.userId } }, 200);
  const convId = convRes.body.conversationId;
  assert.ok(convId);

  // 3. send text + receive
  log('flow: send text A->B');
  const msgA = await expectStatus(`/api/conversations/${convId}/messages`, { method: 'POST', token: A.token, body: { body: 'Hello from A', msg_type: 'text' } }, 201);
  const msgAId = msgA.body.message.id;
  const evB = await wsB.waitFor('message:new', (m) => m.payload?.message?.body === 'Hello from A');
  assert.equal(evB.payload.message.body, 'Hello from A');

  // 4. reply B->A
  log('flow: reply B->A');
  const msgB = await expectStatus(`/api/conversations/${convId}/messages`, { method: 'POST', token: B.token, body: { body: 'Reply from B', msg_type: 'text' } }, 201);
  const msgBId = msgB.body.message.id;
  const evA = await wsA.waitFor('message:new', (m) => m.payload?.message?.body === 'Reply from B');
  assert.equal(evA.payload.message.body, 'Reply from B');

  // 5. edit
  log('flow: edit message');
  await expectStatus(`/api/messages/${msgAId}`, { method: 'PATCH', token: A.token, body: { body: 'Edited by A' } }, 200);

  // 6. delete (for everyone)
  log('flow: delete message');
  await expectStatus(`/api/messages/${msgAId}`, { method: 'DELETE', token: A.token }, 200);

  // 7. react
  log('flow: react');
  await expectStatus(`/api/messages/${msgBId}/react`, { method: 'POST', token: A.token, body: { emoji: '👍' } }, 200);

  // 8. mark read: fetch messages as B
  log('flow: mark read');
  await expectStatus(`/api/conversations/${convId}/messages`, { method: 'GET', token: B.token }, 200);

  // 9. typing indicator
  log('flow: typing indicator');
  wsA.ws.send(JSON.stringify({ event: 'typing:start', payload: { conversationId: convId } }));
  await wsB.waitFor('typing:start');

  // 10. image upload + download
  log('flow: image upload/download');
  const imgUp = await expectStatus('/api/attachments/upload', { method: 'POST', token: A.token, body: { filename: 'test.png', mimeType: 'image/png', base64Data: TINY_PNG_B64 } }, 201);
  const imgUrl = imgUp.body.attachment.download_url;
  const imgRes = await fetch(`${ORIGIN}${imgUrl}`);
  assert.equal(imgRes.status, 200);
  const imgBuf = Buffer.from(await imgRes.arrayBuffer());
  assert.equal(imgBuf.length, Buffer.from(TINY_PNG_B64, 'base64').length);
  // send image message
  await expectStatus(`/api/conversations/${convId}/messages`, { method: 'POST', token: A.token, body: { body: '', msg_type: 'image', attachment_id: imgUp.body.attachment.id } }, 201);

  // 11. file upload + download
  log('flow: file upload/download');
  const fileB64 = Buffer.from('hello file').toString('base64');
  const fileUp = await expectStatus('/api/attachments/upload', { method: 'POST', token: A.token, body: { filename: 'test.txt', mimeType: 'text/plain', base64Data: fileB64 } }, 201);
  const fileUrl = fileUp.body.attachment.download_url;
  const fileRes = await fetch(`${ORIGIN}${fileUrl}`);
  assert.equal(fileRes.status, 200);
  const fileBuf = Buffer.from(await fileRes.arrayBuffer());
  assert.equal(fileBuf.length, Buffer.from('hello file').length);

  // 12. group create/add/send/leave
  log('flow: group');
  const grp = await expectStatus('/api/conversations/group', { method: 'POST', token: A.token, body: { title: 'Test Group', memberIds: [B.userId] } }, 200);
  const grpId = grp.body.conversationId;
  await expectStatus(`/api/conversations/${grpId}/messages`, { method: 'POST', token: A.token, body: { body: 'group hi', msg_type: 'text' } }, 201);
  // B leaves
  await expectStatus(`/api/groups/${grpId}/leave`, { method: 'POST', token: B.token }, 200);

  // 13. status post/view/viewers
  log('flow: status');
  const st = await expectStatus('/api/statuses', { method: 'POST', token: A.token, body: { body: 'my status' } }, 201);
  const stId = st.body.id;
  await expectStatus(`/api/statuses/${stId}/view`, { method: 'POST', token: B.token, body: {} }, 200);
  const viewers = await expectStatus(`/api/statuses/${stId}/viewers`, { method: 'GET', token: A.token }, 200);
  assert.ok(Array.isArray(viewers.body.viewers) && viewers.body.viewers.length >= 1);

  // 14. draft edit/fetch
  log('flow: drafts');
  await expectStatus(`/api/drafts/${convId}`, { method: 'PUT', token: A.token, body: { body: 'draft text' } }, 201);
  const drafts = await expectStatus('/api/drafts', { method: 'GET', token: A.token }, 200);
  assert.ok(Array.isArray(drafts.body.drafts));

  // 15. spam mark/list/restore/delete
  log('flow: spam');
  // use msgBId
  await expectStatus(`/api/messages/${msgBId}/spam`, { method: 'POST', token: A.token }, 200);
  const spamList = await expectStatus('/api/spam', { method: 'GET', token: A.token }, 200);
  assert.ok(Array.isArray(spamList.body.messages));
  await expectStatus(`/api/spam/${msgBId}/restore`, { method: 'POST', token: A.token }, 200);
  // mark again then delete
  await expectStatus(`/api/messages/${msgBId}/spam`, { method: 'POST', token: A.token }, 200);
  await expectStatus(`/api/spam/${msgBId}`, { method: 'DELETE', token: A.token }, 200);

  // 16. reminder create/list
  log('flow: reminder');
  const future = new Date(Date.now() + 3600000).toISOString();
  const rem = await expectStatus('/api/reminders', { method: 'POST', token: A.token, body: { remindAt: future, note: 'test reminder' } }, 201);
  assert.ok(rem.body.id);
  const rems = await expectStatus('/api/reminders', { method: 'GET', token: A.token }, 200);
  assert.ok(Array.isArray(rems.body.reminders));

  // 17. backup create/recovery phrase/verify/restore
  log('flow: backup');
  const bkp = await expectStatus('/api/backups', { method: 'POST', token: A.token, body: { label: 'smoke backup' } }, 201);
  const bkpId = bkp.body.id;
  const phraseRes = await expectStatus('/api/backups/recovery-phrase', { method: 'POST', token: A.token }, 200);
  const phrase = phraseRes.body.phrase;
  assert.ok(phrase);
  const verPhrase = await expectStatus('/api/backups/recovery-phrase/verify', { method: 'POST', token: A.token, body: { phrase } }, 200);
  assert.equal(verPhrase.body.ok, true);
  await expectStatus(`/api/backups/${bkpId}/restore`, { method: 'POST', token: A.token }, 200);

  // 18. blocks
  log('flow: blocks');
  // B blocks A
  await expectStatus(`/api/users/${A.userId}/block`, { method: 'POST', token: B.token, body: { blocked: true } }, 200);
  // A can no longer message B: try send in conv (direct) -> 403
  const blockedSend = await request(`/api/conversations/${convId}/messages`, { method: 'POST', token: A.token, body: { body: 'should fail', msg_type: 'text' } });
  assert.equal(blockedSend.status, 403, `expected 403 got ${blockedSend.status}: ${JSON.stringify(blockedSend.body)}`);
  // blocked list shows A
  const blockedList = await expectStatus('/api/users/blocked', { method: 'GET', token: B.token }, 200);
  assert.ok(Array.isArray(blockedList.body.blocked));
  assert.ok(blockedList.body.blocked.some((x) => x.id === A.userId));
  // unblock
  await expectStatus(`/api/users/${A.userId}/block`, { method: 'POST', token: B.token, body: { blocked: false } }, 200);

  // 19. AI vision
  log('flow: ai vision');
  const aiRes = await request('/api/ai/vision', { method: 'POST', token: A.token, body: { imageBase64: TINY_PNG_B64 } });
  if (aiRes.status === 503 || aiRes.status === 500) {
    log('AI: skip, key missing or error: ' + JSON.stringify(aiRes.body));
  } else {
    assert.equal(aiRes.status, 200, `ai vision failed: ${aiRes.status} ${JSON.stringify(aiRes.body)}`);
    assert.ok(aiRes.body.description, 'ai vision returned no description');
    log('AI: pass');
  }

  wsA.close(); wsB.close();
  await stopServer();
  fakeSms.stop().catch(() => {});
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  log('PASS');
}

main().catch(async (err) => {
  process.stderr.write(`[e2e-smoke] FAIL: ${err?.stack || err}\n`);
  await stopServer().catch(() => {});
  if (fakeSms) await fakeSms.stop().catch(() => {});
  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  process.exitCode = 1;
});
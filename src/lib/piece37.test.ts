import test from 'node:test';
import assert from 'node:assert/strict';
import { setAccessToken, apiFetch } from './api';
import { defaultDataSaverEnabled, thumbnailLongEdgeForDataSaver } from './dataSaver';

function mockFetch(status: number, body: any) {
  (global as any).fetch = async (path: string, init: any) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify(body),
    json: async () => body,
  });
}

test('piece37 key 632 authenticator application support route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, secret: 'JBSWY3DPEHPK3PXP' });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; seen.method = init.method; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/totp/setup', { method: 'POST', body: '{}' });
  assert.equal(seen.path, '/api/auth/totp/setup');
  assert.equal(res.ok, true);
  assert.equal(res.secret, 'JBSWY3DPEHPK3PXP');
});

test('piece37 key 633 TOTP setup route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, qr: 'data:image/png;base64,abc' });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/totp/setup', { method: 'POST', body: '{}' });
  assert.equal(seen.path, '/api/auth/totp/setup');
  assert.equal(res.ok, true);
  assert.ok(res.qr.startsWith('data:image/png'));
});

test('piece37 key 634 TOTP verification route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, verified: true });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; seen.method = init.method; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/totp/verify', { method: 'POST', body: JSON.stringify({ code: '123456' }) });
  assert.equal(seen.path, '/api/auth/totp/verify');
  assert.equal(seen.method, 'POST');
  assert.equal(res.verified, true);
});

test('piece37 key 636 recovery code regeneration route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, codes: ['AAAA-BBBB', 'CCCC-DDDD'] });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/totp/recovery-codes/regenerate', { method: 'POST', body: '{}' });
  assert.equal(seen.path, '/api/auth/totp/recovery-codes/regenerate');
  assert.equal(res.codes.length, 2);
});

test('piece37 key 637 login security notifications route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { logs: [{ id: 'l1', action: 'login' }] });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/audit-logs', { method: 'GET' });
  assert.equal(seen.path, '/api/auth/audit-logs');
  assert.equal(res.logs[0].action, 'login');
});

test('piece37 key 638 device authorization route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { approvals: [{ id: 'd1', status: 'pending' }] });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/device-approvals', { method: 'GET' });
  assert.equal(seen.path, '/api/auth/device-approvals');
  assert.equal(res.approvals[0].status, 'pending');
});

test('piece37 key 639 trusted device management route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { credentials: [{ id: 'w1', name: 'My phone' }] });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/webauthn/credentials', { method: 'GET' });
  assert.equal(seen.path, '/api/auth/webauthn/credentials');
  assert.equal(res.credentials[0].name, 'My phone');
});

test('piece37 key 640 unauthorized device removal route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, removed: true });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; seen.method = init.method; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/sessions/s1', { method: 'DELETE' });
  assert.equal(seen.path, '/api/auth/sessions/s1');
  assert.equal(seen.method, 'DELETE');
  assert.equal(res.removed, true);
});

test('piece37 key 693 active session inspection route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { sessions: [{ id: 's1', device: 'Chrome' }] });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/sessions', { method: 'GET' });
  assert.equal(seen.path, '/api/auth/sessions');
  assert.equal(res.sessions[0].device, 'Chrome');
});

test('piece37 key 694 remote session termination route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; seen.method = init.method; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/logout-all', { method: 'POST', body: '{}' });
  assert.equal(seen.path, '/api/auth/logout-all');
  assert.equal(seen.method, 'POST');
  assert.equal(res.ok, true);
});

test('piece37 key 696 data export controls route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { url: '/download/export.zip' });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/export', { method: 'GET' });
  assert.equal(seen.path, '/api/auth/export');
  assert.ok(res.url.includes('export'));
});

test('piece37 key 697 data deletion controls route returns body', async () => {
  setAccessToken('tok');
  mockFetch(200, { ok: true, deleted: true });
  const seen: any = {};
  const orig = (global as any).fetch;
  (global as any).fetch = async (path: string, init: any) => { seen.path = path; seen.method = init.method; return orig(path, init); };
  const res: any = await apiFetch('/api/auth/account/delete', { method: 'POST', body: '{}' });
  assert.equal(seen.path, '/api/auth/account/delete');
  assert.equal(seen.method, 'POST');
  assert.equal(res.deleted, true);
});

test('piece37 key 922 low-data mode default is off', () => {
  assert.equal(defaultDataSaverEnabled('cellular'), false);
  assert.equal(defaultDataSaverEnabled('wifi'), false);
  assert.equal(thumbnailLongEdgeForDataSaver(false), 640);
});

test('piece37 key 283 today chat filter buckets today date', async () => {
  const { dateBucket } = await import('./chatTools');
  assert.equal(dateBucket(new Date().toISOString()), 'Today');
});

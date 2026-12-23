import test from 'node:test';
import assert from 'node:assert/strict';
import { setAccessToken, apiFetch } from './api';

test('apiFetch sends exact request and returns json', async () => {
  setAccessToken('tok123');
  let seen: any = null;
  (global as any).fetch = async (path: string, init: any) => {
    seen = { path, init };
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, text: async () => JSON.stringify({ ok: 1 }), json: async () => ({ ok: 1 }) };
  };
  const res = await apiFetch('/api/messages', { method: 'POST', body: JSON.stringify({ body: 'hi' }) });
  assert.deepEqual(res, { ok: 1 });
  assert.equal(seen.path, '/api/messages');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.body, JSON.stringify({ body: 'hi' }));
  assert.equal(seen.init.headers.Authorization, 'Bearer tok123');
});

test('apiFetch throws on 400', async () => {
  (global as any).fetch = async () => ({ ok: false, status: 400, headers: { get: () => 'application/json' }, text: async () => JSON.stringify({ error: 'bad' }), json: async () => ({ error: 'bad' }) });
  await assert.rejects(() => apiFetch('/api/messages', { method: 'POST', body: '{}' }), /bad/);
});








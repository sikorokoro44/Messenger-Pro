import test from 'node:test';
import assert from 'node:assert/strict';
import {
  E2EE_PREFIX,
  ensureLocalKeyBundle,
  encryptE2eeV1,
  decryptE2eeV1,
  computeE2eeSafetyNumber,
  snapshotPeerDevices,
  detectPeerKeyChange,
  describePeerKeyChange,
  verifiedFingerprintKey,
  markSafetyNumberVerified,
  isSafetyNumberVerified,
} from './e2ee';

function storage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    removeItem: (key: string) => { map.delete(key); },
  };
}

test('secure key generation creates a local bundle with private keys in storage', async () => {
  const s = storage();
  const bundle = await ensureLocalKeyBundle(s as any, 'u1');
  assert.ok(bundle.identity.publicKey);
  assert.ok(bundle.identity.privateKey);
  assert.ok(bundle.device.deviceId);
  assert.ok(s.getItem('mp_e2ee_identity_v1_u1'));
  assert.ok(s.getItem('mp_e2ee_device_v1_u1'));
});

test('encrypted message send stores ciphertext and decrypts to the original text', async () => {
  const senderStorage = storage();
  const recipientStorage = storage();
  const sender = await ensureLocalKeyBundle(senderStorage as any, 'u1');
  const recipient = await ensureLocalKeyBundle(recipientStorage as any, 'u2');
  const recipients = [{
    user_id: 'u2',
    device_id: recipient.device.deviceId,
    identity_public_key: recipient.identity.publicKey,
    device_public_key: recipient.device.publicKey,
  }];
  const { body, envelope } = await encryptE2eeV1({
    payload: { text: 'secret hello' },
    conversationId: 'c1',
    sender,
    senderUserId: 'u1',
    recipients,
  });
  assert.ok(body.startsWith(E2EE_PREFIX));
  assert.ok(!body.includes('secret hello'));
  assert.ok(envelope.ciphertext.length > 0);
  const decrypted = await decryptE2eeV1({
    body,
    bundle: recipient,
    conversationId: 'c1',
    senderUserId: 'u1',
  });
  assert.equal(decrypted.text, 'secret hello');
});

test('safety number verification derives a stable 60-digit number', async () => {
  const a = await computeE2eeSafetyNumber(['key-b', 'key-a']);
  const b = await computeE2eeSafetyNumber(['key-a', 'key-b']);
  assert.equal(a, b);
  assert.match(a, /^\d{5}( \d{5}){11}$/);
});

test('key change warning detects changed peer devices', async () => {
  const devicesBefore = [
    { user_id: 'u2', device_id: 'd1', identity_public_key: 'id1', device_public_key: 'dev1' },
  ];
  const devicesAfter = [
    { user_id: 'u2', device_id: 'd1', identity_public_key: 'id2', device_public_key: 'dev1' },
  ];
  const before = snapshotPeerDevices(devicesBefore as any);
  const result = detectPeerKeyChange(before, devicesAfter as any);
  assert.equal(result.warning, true);
  assert.equal(result.identityChanged, true);
  assert.ok(result.changedDevices.includes('d1'));
  assert.match(describePeerKeyChange(result, 'Peer'), /changed/);
});

test('safety number verified mark is stored locally', async () => {
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const store = new Map<string, string>();
  (global as any).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  const fpKey = verifiedFingerprintKey('u1', 'u2');
  assert.equal(isSafetyNumberVerified((global as any).localStorage, 'u1', 'u2', '123'), false);
  markSafetyNumberVerified((global as any).localStorage, 'u1', 'u2', '123');
  assert.equal(isSafetyNumberVerified((global as any).localStorage, 'u1', 'u2', '123'), true);
  assert.ok(store.get(fpKey));
});

import { callEncryptionLabel } from './callExtras';
import { encryptedBackupEnvelope, forwardSecrecyInfo } from './social';

test('call encryption fingerprint is shown in short groups', () => {
  assert.equal(callEncryptionLabel('abcdef123456'), 'ABCD EF12 3456');
});

test('encrypted backup option reports XChaCha20-Poly1305', () => {
  const envelope = encryptedBackupEnvelope({ user_id: 'u1', created_at: '2026-12-24' });
  assert.equal(envelope.cipher, 'XChaCha20-Poly1305');
  assert.equal(envelope.format, 'mp-backup-v1');
  assert.ok(envelope.fields.includes('media keys'));
});

test('forward secrecy uses a new key per message', () => {
  const info = forwardSecrecyInfo();
  assert.equal(info.enabled, true);
  assert.match(info.text, /new key for every message/);
});

import sodium from 'libsodium-wrappers-sumo';

export const E2EE_PREFIX = '[MP-E2EE:v1]';
export const E2EE_ALGORITHM = 'x25519-xchacha20poly1305';
export const E2EE_KEY_BYTES = 32;
export const E2EE_NONCE_BYTES = 24;

export interface E2eeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface LocalIdentityKey {
  publicKey: string;
  privateKey: string;
  createdAt: string;
}

export interface LocalDeviceKey {
  deviceId: string;
  publicKey: string;
  privateKey: string;
  identityPublicKey: string;
  createdAt: string;
}

export interface E2eeKeyBundle {
  identity: LocalIdentityKey;
  device: LocalDeviceKey;
}

export interface E2eeDevicePublic {
  user_id: string;
  device_id: string;
  identity_public_key: string;
  device_public_key: string;
  algorithm?: string;
  key_changed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface E2eeAttachmentDescriptor {
  attachment_id: string;
  key: string;
  nonce: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  kind: 'image' | 'video' | 'audio' | 'file';
}

export interface E2eePayload {
  text: string;
  attachment?: E2eeAttachmentDescriptor;
  sent_at?: string;
}

export interface E2eeWrappedKey {
  user_id: string;
  device_id: string;
  nonce: string;
  wrapped: string;
}

export interface E2eeEnvelope {
  v: 1;
  alg: typeof E2EE_ALGORITHM;
  sender_user_id: string;
  sender_device_id: string;
  sender_device_public_key: string;
  sender_identity_public_key: string;
  nonce: string;
  ciphertext: string;
  keys: E2eeWrappedKey[];
}

export type E2eeDecryptErrorCode = 'not-encrypted' | 'malformed' | 'missing-device-key' | 'auth-failed';

export class E2eeDecryptError extends Error {
  code: E2eeDecryptErrorCode;

  constructor(code: E2eeDecryptErrorCode, message: string) {
    super(message);
    this.name = 'E2eeDecryptError';
    this.code = code;
  }
}

export interface PeerKeySnapshot {
  devices: Array<{ device_id: string; identity_public_key: string; device_public_key: string }>;
}

export interface PeerKeyChangeResult {
  warning: boolean;
  identityChanged: boolean;
  changedDevices: string[];
  addedDevices: string[];
  removedDevices: string[];
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  if (!value) return new Uint8Array();
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export async function initE2ee(): Promise<void> {
  await sodium.ready;
}

function identityStorageKey(userId: string): string {
  return `mp_e2ee_identity_v1_${userId}`;
}

function deviceStorageKey(userId: string): string {
  return `mp_e2ee_device_v1_${userId}`;
}

function parseStoredJson<T>(storage: E2eeStorage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadLocalKeyBundle(storage: E2eeStorage, userId: string): E2eeKeyBundle | null {
  const identity = parseStoredJson<LocalIdentityKey>(storage, identityStorageKey(userId));
  const device = parseStoredJson<LocalDeviceKey>(storage, deviceStorageKey(userId));
  if (!identity?.publicKey || !identity.privateKey || !device?.publicKey || !device.privateKey) return null;
  return { identity, device };
}

/**
 * Generate or load the long-term identity key and this device's X25519 key.
 * Private keys are written only to local storage and are never sent to the server.
 */
export async function ensureLocalKeyBundle(storage: E2eeStorage, userId: string): Promise<E2eeKeyBundle> {
  await initE2ee();
  let identity = parseStoredJson<LocalIdentityKey>(storage, identityStorageKey(userId));
  let device = parseStoredJson<LocalDeviceKey>(storage, deviceStorageKey(userId));

  if (!identity?.publicKey || !identity.privateKey) {
    const pair = sodium.crypto_box_keypair();
    identity = {
      publicKey: bytesToBase64(pair.publicKey),
      privateKey: bytesToBase64(pair.privateKey),
      createdAt: new Date().toISOString(),
    };
    storage.setItem(identityStorageKey(userId), JSON.stringify(identity));
  }

  if (!device?.publicKey || !device.privateKey || !device.deviceId) {
    const pair = sodium.crypto_box_keypair();
    device = {
      deviceId: `dev_${sodium.to_hex(sodium.randombytes_buf(8))}`,
      publicKey: bytesToBase64(pair.publicKey),
      privateKey: bytesToBase64(pair.privateKey),
      identityPublicKey: identity.publicKey,
      createdAt: new Date().toISOString(),
    };
    storage.setItem(deviceStorageKey(userId), JSON.stringify(device));
  } else if (device.identityPublicKey !== identity.publicKey) {
    device = { ...device, identityPublicKey: identity.publicKey };
    storage.setItem(deviceStorageKey(userId), JSON.stringify(device));
  }

  return { identity, device };
}

export function publicDeviceRecord(userId: string, bundle: E2eeKeyBundle): {
  device_id: string;
  identity_public_key: string;
  device_public_key: string;
  algorithm: string;
} {
  return {
    device_id: bundle.device.deviceId,
    identity_public_key: bundle.identity.publicKey,
    device_public_key: bundle.device.publicKey,
    algorithm: E2EE_ALGORITHM,
  };
}

function aadForConversation(conversationId: string): Uint8Array {
  return new TextEncoder().encode(`mp-e2ee-v1:${conversationId}`);
}

function decodePublicKey(value: string): Uint8Array {
  const bytes = base64ToBytes(value);
  if (bytes.length !== E2EE_KEY_BYTES) throw new Error('Invalid public key length');
  return bytes;
}

export async function encryptE2eeV1(params: {
  payload: E2eePayload;
  conversationId: string;
  sender: E2eeKeyBundle;
  senderUserId: string;
  recipients: E2eeDevicePublic[];
}): Promise<{ body: string; envelope: E2eeEnvelope }> {
  await initE2ee();
  const { payload, conversationId, sender, senderUserId, recipients } = params;

  const uniqueRecipients = new Map<string, E2eeDevicePublic>();
  for (const recipient of recipients) {
    if (!recipient?.user_id || !recipient?.device_id || !recipient?.device_public_key) continue;
    uniqueRecipients.set(`${recipient.user_id}:${recipient.device_id}`, recipient);
  }
  if (uniqueRecipients.size === 0) {
    throw new Error('No recipient device keys are available.');
  }

  const messageKey = sodium.randombytes_buf(E2EE_KEY_BYTES);
  const nonce = sodium.randombytes_buf(E2EE_NONCE_BYTES);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    plaintext,
    aadForConversation(conversationId),
    null,
    nonce,
    messageKey
  );

  const senderPrivate = base64ToBytes(sender.device.privateKey);
  const keys: E2eeWrappedKey[] = [];
  for (const recipient of uniqueRecipients.values()) {
    const recipientPublic = decodePublicKey(recipient.device_public_key);
    const wrapNonce = sodium.randombytes_buf(E2EE_NONCE_BYTES);
    const wrapped = sodium.crypto_box_curve25519xchacha20poly1305_easy(
      messageKey,
      wrapNonce,
      recipientPublic,
      senderPrivate
    );
    keys.push({
      user_id: recipient.user_id,
      device_id: recipient.device_id,
      nonce: bytesToBase64(wrapNonce),
      wrapped: bytesToBase64(wrapped),
    });
  }

  const envelope: E2eeEnvelope = {
    v: 1,
    alg: E2EE_ALGORITHM,
    sender_user_id: senderUserId,
    sender_device_id: sender.device.deviceId,
    sender_device_public_key: sender.device.publicKey,
    sender_identity_public_key: sender.identity.publicKey,
    nonce: bytesToBase64(nonce),
    ciphertext: bytesToBase64(ciphertext),
    keys,
  };
  const body = E2EE_PREFIX + bytesToBase64(new TextEncoder().encode(JSON.stringify(envelope)));
  return { body, envelope };
}

export function isE2eeBody(body: unknown): boolean {
  return typeof body === 'string' && body.startsWith(E2EE_PREFIX);
}

export function parseE2eeEnvelope(body: string): E2eeEnvelope {
  if (!isE2eeBody(body)) throw new E2eeDecryptError('not-encrypted', 'This message is not encrypted.');
  try {
    const raw = body.slice(E2EE_PREFIX.length);
    const decoded = new TextDecoder().decode(base64ToBytes(raw));
    const parsed = JSON.parse(decoded) as E2eeEnvelope;
    if (parsed?.v !== 1 || !parsed.ciphertext || !Array.isArray(parsed.keys) || !parsed.sender_device_public_key) {
      throw new Error('Missing envelope fields');
    }
    return parsed;
  } catch {
    throw new E2eeDecryptError('malformed', 'Encrypted message envelope is malformed.');
  }
}

export async function decryptE2eeV1(params: {
  body: string;
  bundle: E2eeKeyBundle;
  conversationId: string;
  senderUserId?: string;
}): Promise<E2eePayload> {
  await initE2ee();
  const { body, bundle, conversationId } = params;
  const envelope = parseE2eeEnvelope(body);

  const entry = envelope.keys.find((k) => k.device_id === bundle.device.deviceId);
  if (!entry) {
    throw new E2eeDecryptError(
      'missing-device-key',
      'This encrypted message was not encrypted for this device. The key is missing.'
    );
  }

  try {
    const senderPublic = decodePublicKey(envelope.sender_device_public_key);
    const ownPrivate = base64ToBytes(bundle.device.privateKey);
    const wrapNonce = base64ToBytes(entry.nonce);
    const wrapped = base64ToBytes(entry.wrapped);
    const messageKey = sodium.crypto_box_curve25519xchacha20poly1305_open_easy(
      wrapped,
      wrapNonce,
      senderPublic,
      ownPrivate
    );
    if (!messageKey) throw new Error('Key unwrap failed');
    const plaintext = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      base64ToBytes(envelope.ciphertext),
      aadForConversation(conversationId),
      base64ToBytes(envelope.nonce),
      messageKey
    );
    const payload = JSON.parse(new TextDecoder().decode(plaintext)) as E2eePayload;
    if (!payload || typeof payload.text !== 'string') throw new Error('Payload failed validation');
    return payload;
  } catch {
    throw new E2eeDecryptError(
      'auth-failed',
      'Could not decrypt this message. The key is missing, wrong, or the message was changed.'
    );
  }
}

export async function computeE2eeSafetyNumber(identityPublicKeys: string[]): Promise<string> {
  const unique = Array.from(new Set(identityPublicKeys.filter((k) => typeof k === 'string' && k.trim().length > 0))).sort();
  if (unique.length === 0) return '';
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Web Crypto API is unavailable.');
  const material = new TextEncoder().encode(`messenger-pro-e2ee-safety-v1\n${unique.join('\n')}`);
  const digest = new Uint8Array(await subtle.digest('SHA-256', material));
  let value = 0n;
  for (const byte of digest) value = (value << 8n) | BigInt(byte);
  const groups: string[] = [];
  for (let i = 0; i < 12; i++) {
    groups.push((value % 100000n).toString().padStart(5, '0'));
    value /= 100000n;
  }
  return groups.join(' ');
}

export function snapshotPeerDevices(devices: E2eeDevicePublic[]): PeerKeySnapshot {
  const seen = new Map<string, { device_id: string; identity_public_key: string; device_public_key: string }>();
  for (const device of devices) {
    if (!device?.device_id) continue;
    seen.set(device.device_id, {
      device_id: device.device_id,
      identity_public_key: String(device.identity_public_key || ''),
      device_public_key: String(device.device_public_key || ''),
    });
  }
  return {
    devices: Array.from(seen.values()).sort((a, b) => a.device_id.localeCompare(b.device_id)),
  };
}

export function detectPeerKeyChange(
  previous: PeerKeySnapshot | null,
  currentDevices: E2eeDevicePublic[]
): PeerKeyChangeResult {
  const current = snapshotPeerDevices(currentDevices);
  if (!previous) {
    return { warning: false, identityChanged: false, changedDevices: [], addedDevices: [], removedDevices: [] };
  }
  const prevByDevice = new Map(previous.devices.map((d) => [d.device_id, d]));
  const currByDevice = new Map(current.devices.map((d) => [d.device_id, d]));
  const addedDevices: string[] = [];
  const removedDevices: string[] = [];
  const changedDevices: string[] = [];
  let identityChanged = false;

  for (const [deviceId, curr] of currByDevice) {
    const prev = prevByDevice.get(deviceId);
    if (!prev) {
      addedDevices.push(deviceId);
      continue;
    }
    if (prev.device_public_key !== curr.device_public_key || prev.identity_public_key !== curr.identity_public_key) {
      changedDevices.push(deviceId);
      if (prev.identity_public_key !== curr.identity_public_key) identityChanged = true;
    }
  }
  for (const deviceId of prevByDevice.keys()) {
    if (!currByDevice.has(deviceId)) removedDevices.push(deviceId);
  }

  const warning = identityChanged || changedDevices.length > 0 || addedDevices.length > 0 || removedDevices.length > 0;
  return { warning, identityChanged, changedDevices, addedDevices, removedDevices };
}

export function describePeerKeyChange(result: PeerKeyChangeResult, peerName: string): string {
  if (!result.warning) return '';
  if (result.identityChanged || result.changedDevices.length > 0) {
    return `Security warning: the encryption key for ${peerName} changed. Check the safety number before you trust new messages.`;
  }
  if (result.addedDevices.length > 0) {
    return `Security notice: ${peerName} added a new device. Check the safety number to confirm it is really them.`;
  }
  return `Security notice: a device key for ${peerName} is no longer present. Check the safety number.`;
}

export function verifiedFingerprintKey(userId: string, peerUserId: string): string {
  return `mp_e2ee_verified_v1_${userId}_${peerUserId}`;
}

export function peerSnapshotKey(userId: string, peerUserId: string): string {
  return `mp_e2ee_peer_devices_v1_${userId}_${peerUserId}`;
}

export function markSafetyNumberVerified(
  storage: E2eeStorage,
  userId: string,
  peerUserId: string,
  fingerprint: string
): void {
  storage.setItem(verifiedFingerprintKey(userId, peerUserId), fingerprint);
  if (!fingerprint) storage.removeItem?.(verifiedFingerprintKey(userId, peerUserId));
}

export function isSafetyNumberVerified(
  storage: E2eeStorage,
  userId: string,
  peerUserId: string,
  fingerprint: string
): boolean {
  if (!fingerprint) return false;
  try {
    return storage.getItem(verifiedFingerprintKey(userId, peerUserId)) === fingerprint;
  } catch {
    return false;
  }
}

export async function encryptAttachmentBytes(bytes: Uint8Array): Promise<{
  ciphertextBase64: string;
  keyBase64: string;
  nonceBase64: string;
}> {
  await initE2ee();
  const key = sodium.randombytes_buf(E2EE_KEY_BYTES);
  const nonce = sodium.randombytes_buf(E2EE_NONCE_BYTES);
  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(bytes, null, null, nonce, key);
  return {
    ciphertextBase64: bytesToBase64(ciphertext),
    keyBase64: bytesToBase64(key),
    nonceBase64: bytesToBase64(nonce),
  };
}

export const GROUP_E2EE_PREFIX = '[GROUP-E2EE:v1]';

export async function generateGroupKey(): Promise<string> {
  await initE2ee();
  return bytesToBase64(sodium.randombytes_buf(E2EE_KEY_BYTES));
}
export const createGroupKey = generateGroupKey;
export const makeGroupKey = generateGroupKey;
export const newGroupKey = generateGroupKey;

export async function wrapGroupKey(groupKey: string, senderPrivateKey: string, recipientPublicKey: string): Promise<string> {
  await initE2ee();
  const senderPrivate = base64ToBytes(senderPrivateKey);
  const recipientPublic = base64ToBytes(recipientPublicKey);
  const nonce = sodium.randombytes_buf(sodium.crypto_box_NONCEBYTES);
  const wrapped = sodium.crypto_box_easy(base64ToBytes(groupKey), nonce, recipientPublic, senderPrivate);
  return `${bytesToBase64(nonce)}.${bytesToBase64(wrapped)}`;
}
export const wrapGroupKeyForDevice = wrapGroupKey;
export const wrapGroupKeyFor = wrapGroupKey;

export async function unwrapGroupKey(wrapped: string, senderPublicKey: string, recipientPrivateKey: string): Promise<string> {
  await initE2ee();
  const parts = String(wrapped || '').split('.');
  if (parts.length !== 2) throw new Error('Cannot read this message on this phone.');
  const senderPublic = base64ToBytes(senderPublicKey);
  const recipientPrivate = base64ToBytes(recipientPrivateKey);
  const nonce = base64ToBytes(parts[0]);
  const ciphertext = base64ToBytes(parts[1]);
  const opened = sodium.crypto_box_open_easy(ciphertext, nonce, senderPublic, recipientPrivate);
  if (!opened) throw new Error('Cannot read this message on this phone.');
  return bytesToBase64(opened);
}
export const unwrapGroupKeyForDevice = unwrapGroupKey;
export const unwrapGroupKeyFor = unwrapGroupKey;

export async function encryptGroupText(plaintext: string, groupKey: string): Promise<string> {
  await initE2ee();
  const key = base64ToBytes(groupKey);
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(new TextEncoder().encode(plaintext), nonce, key);
  return `${GROUP_E2EE_PREFIX}${bytesToBase64(nonce)}.${bytesToBase64(ciphertext)}`;
}
export const encryptGroupMessage = encryptGroupText;
export const encryptGroup = encryptGroupText;

export async function decryptGroupText(envelope: string, groupKey: string): Promise<string> {
  await initE2ee();
  if (typeof envelope !== 'string' || !envelope.startsWith(GROUP_E2EE_PREFIX)) {
    throw new Error('Cannot read this message on this phone.');
  }
  const rest = envelope.slice(GROUP_E2EE_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 2) throw new Error('Cannot read this message on this phone.');
  const key = base64ToBytes(groupKey);
  const nonce = base64ToBytes(parts[0]);
  const ciphertext = base64ToBytes(parts[1]);
  const opened = sodium.crypto_secretbox_open_easy(ciphertext, nonce, key);
  if (!opened) throw new Error('Cannot read this message on this phone.');
  return new TextDecoder().decode(opened);
}
export const decryptGroupMessage = decryptGroupText;
export const decryptGroup = decryptGroupText;

export function isGroupE2eeBody(body: unknown): boolean {
  return typeof body === 'string' && body.startsWith(GROUP_E2EE_PREFIX);
}

export async function rotateGroupKey(_oldGroupKey?: string): Promise<string> {
  await initE2ee();
  return generateGroupKey();
}
export const rekeyGroup = rotateGroupKey;
export const rotateGroupChatKey = rotateGroupKey;

export async function encryptGroupAttachment(
  bytes: Uint8Array,
  groupKey: string
): Promise<{ ciphertextBase64: string; nonceBase64: string }> {
  await initE2ee();
  const key = base64ToBytes(groupKey);
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(bytes, nonce, key);
  return { ciphertextBase64: bytesToBase64(ciphertext), nonceBase64: bytesToBase64(nonce) };
}
export const encryptGroupFile = encryptGroupAttachment;
export const encryptGroupPhoto = encryptGroupAttachment;

export async function decryptGroupAttachment(
  ciphertextBase64: string,
  nonceBase64: string,
  groupKey: string
): Promise<Uint8Array> {
  await initE2ee();
  const key = base64ToBytes(groupKey);
  const nonce = base64ToBytes(nonceBase64);
  try {
    const opened = sodium.crypto_secretbox_open_easy(base64ToBytes(ciphertextBase64), nonce, key);
    if (!opened) throw new Error('Cannot open this file on this phone.');
    return opened;
  } catch {
    throw new Error('Cannot open this file on this phone.');
  }
}
export const decryptGroupFile = decryptGroupAttachment;
export const decryptGroupPhoto = decryptGroupAttachment;

export async function decryptAttachmentBytes(
  ciphertextBase64: string,
  keyBase64: string,
  nonceBase64: string
): Promise<Uint8Array> {
  await initE2ee();
  try {
    const key = base64ToBytes(keyBase64);
    const nonce = base64ToBytes(nonceBase64);
    if (key.length !== E2EE_KEY_BYTES || nonce.length !== E2EE_NONCE_BYTES) throw new Error('Bad key');
    return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      base64ToBytes(ciphertextBase64),
      null,
      nonce,
      key
    );
  } catch {
    throw new E2eeDecryptError('auth-failed', 'Could not decrypt this attachment. The key is missing or wrong.');
  }
}

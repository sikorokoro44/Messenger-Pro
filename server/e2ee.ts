export const E2EE_ALGORITHM = 'x25519-xchacha20poly1305';
export const E2EE_PREFIX = '[MP-E2EE:v1]';
export const E2EE_PUBLIC_KEY_BYTES = 32;

export interface E2eeKeyPublishInput {
  deviceId: string;
  identityPublicKey: string;
  devicePublicKey: string;
  algorithm: string;
}

function isValidPublicKey(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  try {
    return Buffer.from(value, 'base64').length === E2EE_PUBLIC_KEY_BYTES;
  } catch {
    return false;
  }
}

export function validateE2eeKeyPublishInput(body: unknown): { ok: true; value: E2eeKeyPublishInput } | { ok: false; error: string } {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const deviceId = String(record.device_id ?? record.deviceId ?? '').trim();
  const identityPublicKey = String(record.identity_public_key ?? '').trim();
  const devicePublicKey = String(record.device_public_key ?? '').trim();
  const algorithm = String(record.algorithm ?? E2EE_ALGORITHM).trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(deviceId)) {
    return { ok: false, error: 'Valid device_id is required.' };
  }
  if (!isValidPublicKey(identityPublicKey) || !isValidPublicKey(devicePublicKey)) {
    return { ok: false, error: 'Only 32-byte base64 public keys can be published.' };
  }
  if (algorithm !== E2EE_ALGORITHM) {
    return { ok: false, error: 'Unsupported encryption algorithm.' };
  }
  if ('private_key' in record || 'identity_private_key' in record || 'device_private_key' in record) {
    return { ok: false, error: 'Private keys must never be sent to the server.' };
  }
  return { ok: true, value: { deviceId, identityPublicKey, devicePublicKey, algorithm } };
}

export function isEncryptedMessageBody(body: unknown): boolean {
  return typeof body === 'string' && body.startsWith(E2EE_PREFIX);
}

/**
 * The server stores the ciphertext envelope unchanged. It only knows whether a
 * message is encrypted so notifications, previews and reply quotes do not show
 * raw ciphertext. It never decrypts message text or media.
 */
export function safeMessagePreview(body: unknown): string {
  if (isEncryptedMessageBody(body)) return 'Encrypted message';
  return String(body ?? '');
}

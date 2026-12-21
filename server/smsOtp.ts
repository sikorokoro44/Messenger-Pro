import crypto from 'node:crypto';

/**
 * Server-only SMS OTP primitives.
 *
 * There is deliberately no preview/test code and no client-visible secret. If
 * a real provider is not configured, endpoints must fail closed with JSON. The
 * adapter accepts a generic HTTPS JSON gateway because the deployment may use
 * an existing approved provider; its credentials are never sent to browsers.
 */

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_RESEND_COOLDOWN_MS = 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_REQUEST_WINDOW_MS = 15 * 60_000;
export const OTP_MAX_REQUESTS_PER_IP = 10;
export const OTP_MAX_REQUESTS_PER_PHONE = 5;
export const OTP_PROVIDER_TIMEOUT_MS = 10_000;

const EPHEMERAL_OTP_SECRET = crypto.randomBytes(32).toString('hex');

export interface OtpChallengeState {
  id: string;
  phoneE164: string;
  codeHash: string;
  attempts: number;
  status: string;
  expiresAt: string;
  consumedAt?: string | null;
  purpose: string;
  resendAvailableAt?: string | null;
}

export interface SmsProviderConfig {
  name: 'generic' | 'esms' | 'smsgate';
  enabled: boolean;
  url: string;
  apiKey: string;
  sender: string;
  reason: string;
  username?: string;
  password?: string;
}

export interface SmsDispatchResult {
  ok: boolean;
  provider: string;
  providerMessageId?: string;
  acceptedAt: string;
  error?: string;
  code?: string;
}

export function resolveOtpSecret(env: Record<string, string | undefined> = process.env): string {
  return (
    env.OTP_HASH_SECRET?.trim() ||
    env.SESSION_SECRET?.trim() ||
    EPHEMERAL_OTP_SECRET
  );
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(OTP_LENGTH, '0');
}

export function hashOtpCode(code: string, env: Record<string, string | undefined> = process.env): string {
  return crypto.createHmac('sha256', resolveOtpSecret(env)).update(`mp:sms-otp:v1:${code}`).digest('hex');
}

export function verifyOtpCode(
  codeHash: string,
  code: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const expected = Buffer.from(codeHash, 'hex');
  const actual = Buffer.from(hashOtpCode(code, env), 'hex');
  return expected.length === actual.length && expected.length === 32 && crypto.timingSafeEqual(expected, actual);
}

export type OtpAttemptResult =
  | { ok: true; attemptsUsed: number }
  | { ok: false; reason: 'expired' | 'consumed' | 'status' | 'invalid' | 'exhausted'; attemptsUsed: number; nextStatus?: string };

/**
 * Pure state transition for one OTP guess. The caller persists the returned
 * attempt count/status, so replay, expiry and brute-force rules are testable
 * without SQLite or a provider.
 */
export function evaluateOtpAttempt(
  challenge: OtpChallengeState,
  code: string,
  nowMs = Date.now(),
  maxAttempts = OTP_MAX_ATTEMPTS,
  env: Record<string, string | undefined> = process.env
): OtpAttemptResult {
  const allowedPurposes = new Set(['registration', 'signin', 'sign_in', 'sms_signin', 'sms-signin']);
  if (!allowedPurposes.has(String(challenge.purpose || ''))) {
    return { ok: false, reason: 'status', attemptsUsed: challenge.attempts };
  }
  if (challenge.consumedAt || challenge.status === 'verified' || challenge.status === 'consumed') {
    return { ok: false, reason: 'consumed', attemptsUsed: challenge.attempts, nextStatus: 'consumed' };
  }
  if (challenge.status !== 'pending') {
    return { ok: false, reason: 'status', attemptsUsed: challenge.attempts };
  }
  if (new Date(challenge.expiresAt).getTime() <= nowMs) {
    return { ok: false, reason: 'expired', attemptsUsed: challenge.attempts, nextStatus: 'expired' };
  }
  if (challenge.attempts >= maxAttempts) {
    return { ok: false, reason: 'exhausted', attemptsUsed: challenge.attempts, nextStatus: 'exhausted' };
  }
  if (!verifyOtpCode(challenge.codeHash, code, env)) {
    const attemptsUsed = challenge.attempts + 1;
    return {
      ok: false,
      reason: attemptsUsed >= maxAttempts ? 'exhausted' : 'invalid',
      attemptsUsed,
      nextStatus: attemptsUsed >= maxAttempts ? 'exhausted' : undefined,
    };
  }
  return { ok: true, attemptsUsed: challenge.attempts + 1 };
}

export function resolveSmsProviderConfig(env: Record<string, string | undefined> = process.env): SmsProviderConfig {
  const rawProvider = String(env.SMS_PROVIDER ?? '').trim().toLowerCase();
  const url = String(env.SMS_PROVIDER_URL ?? '').trim().replace(/\/+$/, '');
  const apiKey = String(env.SMS_PROVIDER_API_KEY ?? '').trim();
  const sender = String(env.SMS_PROVIDER_SENDER ?? 'MessengerPro').trim().slice(0, 32) || 'MessengerPro';
  const disabled: SmsProviderConfig = { name: 'generic', enabled: false, url, apiKey: '', sender, reason: '' };

  if (!rawProvider || rawProvider === 'none' || rawProvider === 'disabled') {
    return { ...disabled, reason: 'SMS_PROVIDER is not configured' };
  }
  if (rawProvider === 'esms') {
    // eSMS Africa (eswatini): POST https://sms.esmsafrica.io/api/messages/send with a Bearer key.
    const esmsUrl = (url || 'https://sms.esmsafrica.io/api/messages/send').replace(/\/+$/, '');
    const esmsKey = apiKey || String(env.ESMS_API_KEY ?? '').trim();
    const esmsSender = String(env.SMS_PROVIDER_SENDER ?? env.ESMS_SENDER_ID ?? 'MessengerPro').trim().slice(0, 32) || 'MessengerPro';
    if (!esmsKey || /^MY_/i.test(esmsKey) || /your[-_ ]?(api[-_ ]?)?key/i.test(esmsKey)) {
      return { ...disabled, url: esmsUrl, sender: esmsSender, reason: 'ESMS_API_KEY is missing or still a placeholder' };
    }
    let esmsParsed: URL;
    try {
      esmsParsed = new URL(esmsUrl);
    } catch {
      return { ...disabled, url: esmsUrl, sender: esmsSender, reason: 'SMS_PROVIDER_URL is not a valid URL' };
    }
    if (esmsParsed.protocol !== 'https:' && !['localhost', '127.0.0.1', '::1'].includes(esmsParsed.hostname)) {
      return { ...disabled, url: esmsUrl, sender: esmsSender, reason: 'SMS_PROVIDER_URL must use https' };
    }
    return { name: 'esms', enabled: true, url: esmsUrl, apiKey: esmsKey, sender: esmsSender, reason: '' };
  }
  if (rawProvider === 'smsgate') {
    // SMSGate (sms-gate.app): turns the user's own Android phone into a free SMS
    // gateway. It authenticates with HTTP Basic auth and sends no sender_id.
    const smsgateUrl = (url || 'https://api.sms-gate.app/3rdparty/v1/messages').replace(/\/+$/, '');
    const username = String(env.SMS_PROVIDER_USERNAME ?? '').trim();
    const password = String(env.SMS_PROVIDER_PASSWORD ?? '').trim();
    let smsgateParsed: URL;
    try {
      smsgateParsed = new URL(smsgateUrl);
    } catch {
      return { ...disabled, name: 'smsgate', url: smsgateUrl, username, password, reason: 'SMS_PROVIDER_URL is not a valid URL' };
    }
    const localHost = ['localhost', '127.0.0.1', '::1'].includes(smsgateParsed.hostname);
    if (smsgateParsed.protocol !== 'https:' && !localHost) {
      return { ...disabled, name: 'smsgate', url: smsgateUrl, username, password, reason: 'SMS_PROVIDER_URL must use https (http is allowed only for local tests)' };
    }
    const placeholder = (value: string, kind: string) =>
      !value ||
      /^MY_/i.test(value) ||
      /your[-_ ]?(user(name)?|login|account|password|pass|pwd|secret|token)/i.test(value) ||
      /placeholder|changeme|replace[-_ ]?me|example/i.test(value);
    if (placeholder(username, 'username') || placeholder(password, 'password')) {
      return {
        ...disabled,
        name: 'smsgate',
        url: smsgateUrl,
        username,
        password,
        reason: 'SMS_PROVIDER_USERNAME or SMS_PROVIDER_PASSWORD is missing or still a placeholder',
      };
    }
    return { name: 'smsgate', enabled: true, url: smsgateUrl, apiKey: '', sender: '', reason: '', username, password };
  }
  if (rawProvider !== 'generic') {
    return { ...disabled, reason: `Unsupported SMS_PROVIDER "${rawProvider}"` };
  }
  if (!url) return { ...disabled, reason: 'SMS_PROVIDER_URL is not set' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ...disabled, reason: 'SMS_PROVIDER_URL is not a valid URL' };
  }
  const localHost = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
  if (parsed.protocol !== 'https:' && !localHost) {
    return { ...disabled, reason: 'SMS_PROVIDER_URL must use https (http is allowed only for local tests)' };
  }
  if (!apiKey || /^MY_/i.test(apiKey) || /your[-_ ]?(api[-_ ]?)?key/i.test(apiKey)) {
    return { ...disabled, reason: 'SMS_PROVIDER_API_KEY is missing or still a placeholder' };
  }
  return { name: 'generic', enabled: true, url, apiKey, sender, reason: '' };
}

function sanitizeProviderError(text: string, ...secrets: string[]): string {
  let clean = String(text || '');
  for (const secret of secrets) {
    if (secret) clean = clean.split(secret).join('[redacted]');
  }
  clean = clean
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.slice(0, 180) || 'provider returned an unreadable response';
}

function providerMessageId(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const row = body as Record<string, unknown>;
  for (const key of ['message_id', 'messageId', 'id', 'sid', 'reference', 'txnId']) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 128);
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

function providerRejected(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const row = body as Record<string, unknown>;
  if (row.success === false || row.ok === false || row.delivered === false) {
    return 'provider reported failure';
  }
  if (typeof row.error === 'string' && row.error.trim()) return 'provider reported an error';
  if (Array.isArray(row.errors) && row.errors.length) return 'provider reported validation errors';
  const status = String(row.status ?? '').trim().toLowerCase();
  if (['failed', 'failure', 'invalid', 'rejected', 'error', 'blocked'].includes(status)) {
    return `provider status ${status}`;
  }
  return undefined;
}

/**
 * Returns only whether the provider accepted the SMS for dispatch. Delivery
 * receipts are provider-specific and are not invented here.
 */
export async function sendSmsOtp(params: {
  to: string;
  code: string;
  purpose?: string;
}, env: Record<string, string | undefined> = process.env): Promise<SmsDispatchResult> {
  const config = resolveSmsProviderConfig(env);
  const acceptedAt = new Date().toISOString();
  if (!config.enabled) {
    return { ok: false, provider: config.name, acceptedAt, code: 'sms_provider_not_configured', error: config.reason };
  }
  if (!/^\+[1-9]\d{6,14}$/.test(params.to)) {
    return { ok: false, provider: config.name, acceptedAt, code: 'invalid_phone', error: 'Invalid E.164 phone number.' };
  }
  if (!/^\d{6}$/.test(params.code)) {
    return { ok: false, provider: config.name, acceptedAt, code: 'invalid_otp', error: 'Invalid one-time code.' };
  }

  const isSmsGate = config.name === 'smsgate';
  const secrets = isSmsGate ? [config.username || '', config.password || ''] : [config.apiKey];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OTP_PROVIDER_TIMEOUT_MS);
  try {
    const message = `Messenger Pro code: ${params.code}. It expires in 5 minutes. Do not share it.`;
    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/plain;q=0.9, */*;q=0.8',
        ...(isSmsGate
          ? { Authorization: `Basic ${Buffer.from(`${config.username || ''}:${config.password || ''}`).toString('base64')}` }
          : {
              Authorization: `Bearer ${config.apiKey}`,
              ...(config.name === 'esms' ? {} : { 'X-API-Key': config.apiKey, apikey: config.apiKey }),
            }),
      },
      body: JSON.stringify(
        isSmsGate
          ? { textMessage: { text: message }, phoneNumbers: [params.to] }
          : config.name === 'esms'
            ? { to: params.to, text: message, sender_id: config.sender }
            : {
                to: params.to,
                message,
                sender: config.sender,
                purpose: params.purpose || 'registration',
              }
      ),
      signal: controller.signal,
    });
    const raw = await response.text();
    let body: unknown;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = undefined;
    }
    if (!response.ok) {
      return {
        ok: false,
        provider: config.name,
        acceptedAt,
        code: 'sms_provider_failed',
        error: sanitizeProviderError(raw || `HTTP ${response.status}`, ...secrets),
      };
    }
    const rejected = providerRejected(body);
    if (rejected) {
      return { ok: false, provider: config.name, acceptedAt, code: 'sms_provider_failed', error: rejected };
    }
    return {
      ok: true,
      provider: config.name,
      acceptedAt,
      providerMessageId: providerMessageId(body),
    };
  } catch (err) {
    const timedOut = (err as Error)?.name === 'AbortError';
    return {
      ok: false,
      provider: config.name,
      acceptedAt,
      code: 'sms_provider_failed',
      error: timedOut ? 'SMS provider timed out' : sanitizeProviderError((err as Error)?.message || '', ...secrets),
    };
  } finally {
    clearTimeout(timeout);
  }
}

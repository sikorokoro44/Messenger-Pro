import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergePrivacy, privacyScore } from './privacyCenter';
import {
  LOCK_TIMEOUT_CHOICES,
  LOCK_MODES,
  MAX_UNLOCK_ATTEMPTS,
  UNLOCK_LOCKOUT_SECONDS,
  normalizeLockTimeout,
  normalizeLockMode,
  relockDue,
  unlockState,
  nextUnlockFailure,
  lockModeAllowed,
  AUDIENCES,
  PRIVACY_KEYS,
  DEFAULT_PRIVACY_MATRIX,
  normalizeAudience,
  mergePrivacyMatrix,
  maySee,
  privacyKeyLabel,
  listNameError,
  uniqueIds,
  VIEW_ONCE_TTL_SECONDS,
  viewOnceState,
  sensitiveWarning,
  SECURITY_EVENT_KINDS,
  securityEventText,
  securityHealth,
  RETENTION_CHOICES,
  normalizeRetentionDays,
  CONSENT_KINDS,
  normalizeConsentKind,
  consentText,
  canForward,
  DANGEROUS_EXTENSIONS,
  dangerousAttachment,
  escapeHtml,
  cleanText,
  isValidId,
  loginAnomaly,
  sqlUsesParameters,
} from './security';

test('app lock validates timeout, mode, and relock timing', () => {
  assert.deepEqual(LOCK_TIMEOUT_CHOICES, [0, 30, 60, 300, 900]);
  assert.equal(normalizeLockTimeout('60'), 60);
  assert.equal(normalizeLockTimeout('999'), 60);
  assert.equal(normalizeLockMode('biometric'), 'biometric');
  assert.equal(normalizeLockMode('nope'), null);
  assert.equal(LOCK_MODES.includes('pin'), true);
  assert.equal(relockDue(new Date(Date.now() - 120000).toISOString(), 60, new Date()), true);
  assert.equal(relockDue(new Date().toISOString(), 0, new Date()), true);
  assert.equal(lockModeAllowed('biometric', { biometric: true }), true);
  assert.equal(lockModeAllowed('biometric', { biometric: false }), false);
});

test('failed unlock handling locks after five attempts', () => {
  assert.equal(MAX_UNLOCK_ATTEMPTS, 5);
  assert.equal(UNLOCK_LOCKOUT_SECONDS, 300);
  const locked = unlockState(5, new Date(Date.now() + 10000).toISOString());
  assert.equal(locked.allowed, false);
  assert.ok(locked.waitSeconds > 0);
  const failure = nextUnlockFailure(4, new Date());
  assert.equal(failure.fails, 5);
  assert.equal(failure.locked, true);
  assert.ok(failure.lockedUntil);
});

test('lock recovery reports login anomalies and security health', () => {
  const anomaly = loginAnomaly({ ip: '1.1.1.1', device: 'A' }, { ip: '2.2.2.2', device: 'B' });
  assert.equal(anomaly.suspicious, true);
  const health = securityHealth([{ key: 'pin', ok: false }]);
  assert.equal(health.open.includes('pin'), true);
  assert.ok(health.score < 100);
});

test('privacy settings support audiences, lists, exceptions, and view-once', () => {
  assert.deepEqual(AUDIENCES, ['everyone', 'contacts', 'nobody', 'custom']);
  assert.ok(PRIVACY_KEYS.includes('last_seen'));
  assert.ok(PRIVACY_KEYS.includes('profile_photo'));
  assert.ok(PRIVACY_KEYS.includes('read_receipts'));
  const merged = mergePrivacyMatrix({ last_seen: 'everyone' });
  assert.equal(merged.last_seen, 'everyone');
  assert.equal(merged.read_receipts, DEFAULT_PRIVACY_MATRIX.read_receipts);
  assert.equal(maySee('contacts', { isContact: true }), true);
  assert.equal(maySee('contacts', { isContact: false }), false);
  assert.equal(listNameError(''), 'Give the list a name');
  assert.deepEqual(uniqueIds(['a', 'a', 'b']), ['a', 'b']);
  assert.equal(VIEW_ONCE_TTL_SECONDS, 600);
  const expired = viewOnceState({ expires_at: new Date(Date.now() - 1).toISOString() });
  assert.equal(expired.viewable, false);
  assert.equal(expired.reason, 'This media has expired');
});

test('blocked words, screenshot warnings, reporting helpers, and sql safety work', () => {
  assert.equal(sensitiveWarning('nudity'), 'This media may show adult content. Tap to open.');
  assert.equal(SECURITY_EVENT_KINDS.includes('lock_failed'), true);
  assert.equal(securityEventText('lock_failed'), 'Wrong app lock code');
  assert.equal(consentText('privacy'), 'I have read the privacy notice');
  assert.equal(normalizeConsentKind('privacy'), 'privacy');
  assert.equal(normalizeRetentionDays(30), 30);
  assert.equal(normalizeRetentionDays(999), 0);
  assert.equal(canForward({ forwarding_locked: 1 }), false);
  assert.ok(DANGEROUS_EXTENSIONS.includes('exe'));
  assert.equal(dangerousAttachment('virus.exe'), true);
  assert.equal(escapeHtml('<b>x</b>'), '&lt;b&gt;x&lt;/b&gt;');
  assert.equal(cleanText('  hello  ', 5), 'hello');
  assert.equal(isValidId('abc-123'), true);
  assert.equal(sqlUsesParameters(['SELECT 1 WHERE id = ?']), true);
  assert.equal(loginAnomaly(null, {}).suspicious, true);
  assert.equal(privacyKeyLabel('last_seen'), 'Last seen');
});


test('screenshot warning capability defaults on and affects privacy score', () => {
  const settings = mergePrivacy({});
  assert.equal(settings.screenshot_warning, true);
  const score = privacyScore(settings);
  assert.ok(score.score >= 15);
});

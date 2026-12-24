import test from 'node:test';
import assert from 'node:assert/strict';
import * as Acc from './account';
import * as Tr from './transcribe';
import * as M from './media';
import * as ML from './mediaLibrary';
import * as Sec from './security';

test('Piece 55: account risk detection, consents and onboarding', () => {
  assert.equal(Acc.riskLevel({ failed_attempts: 0, sessions: 1 }), 'low');
  assert.equal(Acc.riskLevel({ failed_attempts: 1, sessions: 1 }), 'low');
  assert.equal(Acc.riskLevel({ failed_attempts: 3, new_device: true, sessions: 2 }), 'medium', 'failed tries and a new device raise risk');
  assert.equal(Acc.riskLevel({ failed_attempts: 0, country_change: true }), 'medium', 'country change raises risk');
  assert.equal(Acc.riskLevel({ failed_attempts: 3, new_device: true, country_change: true, sessions: 9 }), 'high', 'many risk signs raise risk to high');

  const record = Acc.mergeConsent({ terms: true, privacy: true, accepted_at: '2026-12-22T10:00:00.000Z' });
  assert.equal(record.terms, true);
  assert.equal(record.privacy, true);
  assert.equal(record.accepted_at, '2026-12-22T10:00:00.000Z');
  assert.equal(Acc.consentComplete(record), true);
  assert.equal(Acc.consentComplete({ terms: true }), false, 'terms alone must not complete consent');
  assert.equal(Acc.consentComplete({ privacy: true }), false, 'privacy alone must not complete consent');
  assert.equal(Acc.consentComplete({ terms: true, privacy: true }), true);

  assert.deepEqual(Acc.ONBOARDING_STEPS, ['phone', 'profile', 'privacy', 'notifications', 'contacts']);
  assert.equal(Acc.onboardingProgress('phone').percent, 20);
  assert.equal(Acc.onboardingProgress('contacts').done, true);
  assert.equal(Acc.onboardingProgress('contacts').percent, 100);
  assert.equal(Acc.onboardingProgress('unknown').step, 'phone');
});

test('Piece 55: message translation request and label', () => {
  const req = Tr.translateRequest('Hello there', 'zu');
  assert.ok(req);
  assert.equal(req?.text, 'Hello there');
  assert.match(String(req?.language), /isiZulu/);
  const prompt = Tr.translatePrompt('Hello there', 'zu');
  assert.match(String(prompt), /Translate this message to isiZulu/);
  assert.match(String(prompt), /Answer with the translation only/);
  assert.equal(Tr.translateRequest('', 'zu'), null);
  assert.equal(Tr.translationLabel('Hello', 'Sawubona'), 'Sawubona');
  assert.equal(Tr.translationLabel('Hello', ''), 'Translation not ready');
});

test('Piece 55: video picker keeps one video and voice forward limit', () => {
  assert.equal(M.multipleSelectionCheck(1, 'video').ok, true);
  assert.equal(M.multipleSelectionCheck(2, 'video').ok, false, 'a second video in the same pick is refused');
  assert.equal(M.multipleSelectionCheck(2, 'video').limit, 1);

  assert.equal(M.MAX_VOICE_FORWARD, 5);
  assert.deepEqual(ML.forwardedTargets(['a', 'b', 'a', 'c'], 5), ['a', 'b', 'c'], 'duplicate targets must be removed');
  assert.deepEqual(ML.forwardedTargets('a,b,c,d,e,f', M.MAX_VOICE_FORWARD), ['a', 'b', 'c', 'd', 'e'], 'forward limit must stop at five');
});

test('Piece 55: brute-force lockout and HTML output encoding', () => {
  assert.deepEqual(Acc.lockoutAfter(4), { locked: false, minutes: 0 });
  assert.deepEqual(Acc.lockoutAfter(5), { locked: true, minutes: 15 }, 'five wrong tries must lock for fifteen minutes');
  assert.deepEqual(Acc.lockoutAfter(8), { locked: true, minutes: 15 });

  assert.equal(Sec.escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(Sec.escapeHtml("Tom & Jerry's"), 'Tom &amp; Jerry&#39;s');
});

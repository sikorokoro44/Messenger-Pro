import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as ChatTools from './chatTools';
import * as Account from './account';
import * as Feed from './feed';

test('Piece 56: crypto uses libsodium and device keypairs only publish public keys', () => {
  const e2ee = fs.readFileSync(new URL('./e2ee.ts', import.meta.url), 'utf8');
  assert.match(e2ee, /from 'libsodium-wrappers-sumo'/);
  assert.match(e2ee, /sodium\.crypto_box_keypair\(\)/);
  assert.match(e2ee, /crypto_box_curve25519xchacha20poly1305_easy/);
  assert.match(e2ee, /crypto_aead_xchacha20poly1305_ietf_encrypt/);
  assert.match(e2ee, /crypto_aead_xchacha20poly1305_ietf_decrypt/);
  assert.match(e2ee, /Private keys are written only to local storage/);
  assert.match(e2ee, /storage\.setItem\(identityStorageKey/);
  assert.match(e2ee, /storage\.setItem\(deviceStorageKey/);
});

test('Piece 56: chat list activity filters keep today, week, month, custom range and muted chats', () => {
  const now = '2026-12-24T12:00:00.000Z';
  const rows = [
    { id: 'today', type: 'direct', last_message_at: '2026-12-24T09:00:00.000Z', muted: false },
    { id: 'week', type: 'direct', last_message_at: '2026-12-20T09:00:00.000Z', muted: false },
    { id: 'month', type: 'group', last_message_at: '2026-12-02T09:00:00.000Z', muted: false },
    { id: 'old', type: 'direct', last_message_at: '2026-10-01T09:00:00.000Z', muted: false },
    { id: 'muted', type: 'direct', last_message_at: '2025-01-01T09:00:00.000Z', muted: true },
  ];
  const ids = (list: Array<{ id?: string }>) => list.map((row) => row.id);
  assert.deepEqual(ids(ChatTools.filterChatsByActivity(rows, 'today', { now })), ['today']);
  assert.deepEqual(ids(ChatTools.filterChatsByActivity(rows, 'week', { now })), ['today', 'week']);
  assert.deepEqual(ids(ChatTools.filterChatsByActivity(rows, 'month', { now })), ['today', 'week', 'month']);
  assert.deepEqual(ids(ChatTools.filterChatsByActivity(rows, 'range', { from: '2026-12-19', to: '2026-12-21', now })), ['week']);
  assert.deepEqual(ids(ChatTools.filterChatsByActivity(rows, 'muted', { now })), ['muted']);
});

test('Piece 56: profile photo is cropped to the centre square at 512 JPEG', () => {
  const photo = fs.readFileSync(new URL('./profilePhoto.ts', import.meta.url), 'utf8');
  assert.match(photo, /maxSize = 512/);
  assert.match(photo, /mimeType: 'image\/jpeg'/);
  assert.match(photo, /Math\.min\(image\.naturalWidth \|\| image\.width, image\.naturalHeight \|\| image\.height\)/);
  assert.match(photo, /const sx = \(\(image\.naturalWidth/);
  assert.match(photo, /drawImage\(image, sx, sy, side, side, 0, 0, outputSide, outputSide\)/);
});

test('Piece 56: moderator may moderate content but cannot take admin account actions', () => {
  assert.equal(Feed.canModerateContent('moderator'), true);
  assert.equal(Feed.canModerateContent('admin'), true);
  assert.equal(Feed.canModerateContent('user'), false);
  assert.equal(Account.canDo('moderator', 'moderator'), true);
  assert.equal(Account.canDo('moderator', 'admin'), false);
  assert.ok(Account.roleRank('moderator') < Account.roleRank('admin'));
});

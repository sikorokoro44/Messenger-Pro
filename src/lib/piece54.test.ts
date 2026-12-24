import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from './contacts';
import * as S from './social';
import * as CM from './community';
import * as M from './media';
import * as ML from './mediaLibrary';

test('Piece 54: contact groups and birthday reminders', () => {
  assert.deepEqual(C.CONTACT_CATEGORIES, ['family', 'friend', 'work', 'school', 'other']);
  for (const cat of ['family', 'friend', 'work', 'school', 'other']) {
    assert.equal(C.normalizeCategory(cat.toUpperCase()), cat, `category ${cat} must be kept`);
  }
  assert.equal(C.normalizeCategory('stranger'), 'other');

  const day = new Date('2026-12-22T10:00:00Z');
  assert.equal(C.birthdayDue('1990-12-22', day), true, 'birthday on the day must be flagged');
  assert.equal(C.birthdayDue('1990-12-23', day), false, 'other days must not be flagged');
  assert.deepEqual(
    S.birthdaysToday(
      [
        { display_name: 'Zoe', birthday: '1990-12-22' },
        { display_name: 'Sam', birthday: '1990-01-01' },
      ],
      day
    ),
    ['Zoe']
  );
  assert.equal(S.birthdayReminderText(['Zoe']), 'Zoe has a birthday today');
  assert.equal(S.birthdayReminderText(['Zoe', 'Sam']), 'Zoe and 1 more have a birthday today');
  assert.equal(S.birthdayReminderText([]), null, 'no birthday must make no reminder');
});

test('Piece 54: contact frequency, custom ordering and sync conflict', () => {
  assert.deepEqual(
    C.interactionCounts([
      { sender_id: 'u1' },
      { sender_id: 'u1' },
      { sender_id: 'u2' },
    ]),
    { u1: 2, u2: 1 },
    'messages must be counted per person'
  );
  const ordered = C.sortContacts(
    [
      { display_name: 'Second', sort_order: 20, is_pinned: 0 },
      { display_name: 'First', sort_order: 10, is_pinned: 0 },
      { display_name: 'Third', sort_order: 30, is_pinned: 0 },
    ],
    'custom'
  );
  assert.deepEqual(ordered.map((r) => r.display_name), ['First', 'Second', 'Third']);

  const conflict = C.mergeContacts(
    { display_name: 'Local Name', phone_e164: '+26876000001' },
    { display_name: 'Remote Name', phone_e164: '+26876000001' }
  );
  assert.equal(conflict.conflict, true, 'different values must report a conflict');
  assert.ok(conflict.fields.includes('display_name'));
  assert.equal(conflict.merged?.display_name, 'Local Name', 'the local value must win');

  const same = C.mergeContacts(
    { display_name: 'Same' },
    { display_name: 'Same' }
  );
  assert.equal(same.conflict, false);
});

test('Piece 54: reply and mention notifications and text selection', () => {
  assert.match(S.replyNoticeText('Zoe', 'hello there and more'), /^Zoe replied: hello there and more/);
  assert.equal(S.replyNoticeText('Zoe', ''), 'Zoe replied to you');
  assert.deepEqual(S.mentionHandles('hi @Sipho and @maria_x plus @sipho'), ['sipho', 'maria_x']);
  assert.match(S.mentionNoticeText('Zoe', 'ping'), /^Zoe mentioned you: ping/);
  assert.equal(S.mentionNoticeText('Zoe', ''), 'Zoe mentioned you');
  assert.equal(S.plainCopyText(' **bold** and __under__ and ~~strike~~ '), 'bold and under and strike');
});

test('Piece 54: community branding, rules and analytics', () => {
  assert.equal(CM.brandColor('#ABCDEF'), '#abcdef');
  assert.equal(CM.brandColor('2563eb'), '#2563eb');
  assert.equal(CM.brandColor('blue'), '#2563eb', 'bad colour must fall back');
  const manyLines = Array.from({ length: 25 }, (_, i) => ` rule ${i + 1} `).join('\n');
  const rules = CM.rulesText(`\n${manyLines}\n\n`).split('\n');
  assert.equal(rules.length, 20, 'rules must keep at most twenty lines');
  assert.equal(rules[0], 'rule 1', 'rules must be trimmed');
  const analytics = CM.communityAnalytics({ members: 5, pending: 2, posts: 3, events: 1, polls: 2, files: 4, active: 6 });
  assert.equal(analytics.members, 5);
  assert.equal(analytics.pending, 2);
  assert.equal(analytics.items, 10);
  assert.equal(analytics.active, 6);
  assert.match(analytics.text, /5 members, 2 waiting, 10 items/);
});

test('Piece 54: community directory and discovery', () => {
  const members = [
    { display_name: 'Amy', role: 'member', status: 'approved' },
    { display_name: 'Bob', role: 'moderator', status: 'approved' },
    { display_name: 'Cat', role: 'owner', status: 'approved' },
    { display_name: 'Dan', role: 'admin', status: 'pending' },
  ];
  assert.deepEqual(CM.directoryMembers(members).map((m) => m.display_name), ['Cat', 'Bob', 'Amy']);
  assert.deepEqual(CM.searchMembers(CM.directoryMembers(members), 'am').map((m) => m.display_name), ['Amy']);
  const communities = [
    { id: 'pub', name: 'Town News', description: 'Local events', is_public: 1 },
    { id: 'priv', name: 'Town Secret', description: 'Hidden', is_public: 0 },
    { id: 'gone', name: 'Town Old', description: 'Old', is_public: 1, deleted_at: '2026-01-01' },
  ];
  assert.deepEqual(CM.searchCommunities(communities, 'town').map((c) => c.id), ['pub'], 'discovery finds public by name or description and hides private and deleted');
  assert.deepEqual(CM.searchCommunities(communities, 'events').map((c) => c.id), ['pub'], 'discovery must search the description');
  assert.equal(CM.isPublicCommunity(communities[0]), true);
  assert.equal(CM.needsApproval(communities[1]), true);
  assert.deepEqual(CM.canJoin(communities[1], null), { ok: true, pending: true });
  assert.equal(CM.isPublicCommunity(communities[2]), true, 'public flag is true on the deleted row');
  assert.equal(CM.needsApproval({ is_public: 1, join_approval: 1 }), true);
});

test('Piece 54: community roles and channel permissions', () => {
  assert.equal(CM.roleRank('owner'), 4);
  assert.equal(CM.roleRank('admin'), 3);
  assert.equal(CM.roleRank('moderator'), 2);
  assert.equal(CM.roleRank('member'), 1);
  assert.equal(CM.canManageCommunity('owner'), true);
  assert.equal(CM.canManageCommunity('admin'), true);
  assert.equal(CM.canManageCommunity('moderator'), false);
  assert.equal(CM.canModerateCommunity('moderator'), true);
  assert.equal(CM.canPostInChannel('announcement', 'owner'), true);
  assert.equal(CM.canPostInChannel('announcement', 'admin'), true);
  assert.equal(CM.canPostInChannel('announcement', 'moderator'), true);
  assert.equal(CM.canPostInChannel('announcement', 'member'), false);
  assert.equal(CM.canPostInChannel('discussion', 'member'), true);
  assert.equal(CM.canPostInChannel('read_only', 'owner'), true);
  assert.equal(CM.canPostInChannel('read_only', 'admin'), true);
  assert.equal(CM.canPostInChannel('read_only', 'moderator'), false);
  assert.equal(CM.canPostInChannel('read_only', 'member'), false);
  assert.equal(CM.channelPermissions('read_only').react, true);
});

test('Piece 54: community deletion grace and restore', () => {
  const now = new Date('2026-12-22T10:00:00Z');
  assert.equal(CM.deletionDaysLeft('2026-12-01T10:00:00Z', now), 9);
  assert.equal(CM.canRestoreCommunity('2026-12-01T10:00:00Z', now), true);
  assert.equal(CM.canRestoreCommunity('2026-11-01T10:00:00Z', now), false);
  assert.equal(CM.deletionDaysLeft('2026-11-01T10:00:00Z', now), 0);
});

test('Piece 54: image picking, editing, rotation, metadata and privacy', () => {
  assert.equal(M.multipleSelectionCheck(10, 'image').ok, true);
  assert.equal(M.multipleSelectionCheck(11, 'image').ok, false);
  assert.equal(M.multipleSelectionCheck(11, 'image').limit, 10);
  assert.match(M.multipleSelectionCheck(11, 'image').reason || '', /10 image files/);
  assert.equal(M.multipleSelectionCheck(0, 'image').ok, false);

  assert.equal(S.normalizeMediaSource('gallery'), 'gallery');
  assert.equal(S.normalizeMediaSource('camera'), 'camera');
  assert.equal(S.normalizeMediaSource('unknown'), null);
  for (const name of ['photo.jpg', 'clip.mp4', 'note.m4a', 'file.pdf']) {
    assert.equal(M.fileCheck(name, 1024).ok, true, `${name} must be accepted by the picker`);
  }

  assert.equal(M.normalizeRotation(0), 0);
  assert.equal(M.normalizeRotation(90), 90);
  assert.equal(M.normalizeRotation(180), 180);
  assert.equal(M.normalizeRotation(270), 270);
  assert.equal(M.normalizeRotation(45), 0);

  const edit = M.validateImageEdit({ rotate: 90, crop: { x: 1, y: 2, w: 30, h: 40 }, annotate: 'hello', markup: 'line' });
  assert.equal(edit.ok, true);
  assert.equal(edit.edit.rotate, 90);
  assert.deepEqual(edit.edit.crop, { x: 1, y: 2, w: 30, h: 40 });
  assert.equal(edit.edit.annotate, 'hello');
  assert.equal(edit.edit.markup, 'line');
  assert.equal(M.validateImageEdit({ crop: { x: -1, y: 0, w: 10, h: 10 } }).ok, false);
  assert.equal(M.validateImageEdit({ markup: '   ' }).ok, false);
  assert.equal(M.validateImageEdit({ markup: '   ' }).error, 'The drawing is empty');
  const longNote = M.validateImageEdit({ annotate: 'x'.repeat(200) });
  assert.equal(longNote.edit.annotate?.length, 160, 'the note must stop at 160 letters');

  const stripped = M.stripMetadataFields();
  for (const field of ['gps', 'camera_model', 'date_taken', 'owner_name']) {
    assert.ok(stripped.stripped.includes(field), `${field} must be removed`);
  }
  assert.equal(M.canDownload('everyone', false), true);
  assert.equal(M.canDownload('nobody', true), false);
  assert.equal(M.canDownload('chat', true), true);
  assert.equal(M.canDownload('chat', false), false);
});

test('Piece 54: video preview, compression, quality, trim, playback and speed', () => {
  const info = M.fileCheck('clip.mp4', 1024 * 1024);
  assert.equal(info.kind, 'video');
  assert.equal(info.ok, true);
  assert.equal(M.previewable(info.kind), true);
  assert.equal(M.sizeText(1024 * 1024), '1.0 MB');

  assert.equal(M.normalizeVideoQuality('720p'), '720p');
  assert.equal(M.normalizeVideoQuality('144p'), '144p');
  assert.equal(M.normalizeVideoQuality('999p'), '360p');
  const low = M.videoCompressionPlan('144p', 60);
  const high = M.videoCompressionPlan('720p', 60);
  assert.ok(low.bitrateKbps > 0 && low.estimatedMb > 0);
  assert.ok(high.bitrateKbps > low.bitrateKbps, 'higher quality must use a higher bitrate');
  assert.ok(high.estimatedMb > low.estimatedMb, 'higher quality must give a bigger size estimate');

  assert.equal(M.trimWindow(1, 5, 10).ok, true);
  assert.equal(M.trimWindow(5, 1, 10).ok, false);
  assert.equal(M.trimWindow(0, 12, 10).ok, false);
  assert.equal(M.trimWindow(1, 1.5, 10).ok, false);

  const play = S.videoPlayback(100, 25);
  assert.equal(play.canPlay, true);
  assert.equal(play.canSeek, true);
  assert.equal(play.percent, 25);
  const paused = S.videoPlayback(100, 40);
  assert.equal(paused.canPause, true);
  assert.equal(paused.remaining, 60);
  assert.equal(S.videoPlayback(100, 100).canPause, false);

  assert.equal(M.normalizeSpeed(0.5), 0.5);
  assert.equal(M.normalizeSpeed(1.25), 1.25);
  assert.equal(M.normalizeSpeed(2), 2);
  assert.equal(M.normalizeSpeed(3), 1);
});

test('Piece 54: video format and size validation', () => {
  assert.equal(M.fileCheck('page.html', 100).ok, false);
  assert.equal(M.fileCheck('script.js', 100).ok, false);
  assert.equal(M.fileCheck('vector.svg', 100).ok, false);
  assert.equal(M.fileCheck('clip.mp4', 1024).ok, true);
  assert.equal(ML.attachmentError({ name: 'big.mp4', size: 26 * 1024 * 1024, mime: 'video/mp4' }), 'File is larger than 25 MB');
  assert.equal(ML.attachmentError({ name: 'ok.mp4', size: 25 * 1024 * 1024, mime: 'video/mp4' }), null);
});

test('Piece 54: voice recording, compression, audio validation, progress and recovery', () => {
  const started = '2026-12-22T10:00:00Z';
  const live = M.recordingIndicator(started, null, new Date('2026-12-22T10:00:07Z'));
  assert.equal(live.recording, true);
  assert.equal(live.seconds, 7);
  const done = M.recordingIndicator(started, '2026-12-22T10:00:05Z', new Date('2026-12-22T10:00:20Z'));
  assert.equal(done.recording, false);
  assert.equal(done.seconds, 5);

  assert.equal(M.normalizeBitrate(32), 32);
  assert.equal(M.normalizeBitrate(64), 64);
  assert.equal(M.normalizeBitrate(96), 96);
  assert.equal(M.normalizeBitrate(128), 128);
  assert.equal(M.normalizeBitrate(50), 64);

  assert.equal(M.fileCheck('voice.m4a', 1024).kind, 'audio');
  assert.equal(M.fileCheck('voice.m4a', 1024).ok, true);
  assert.equal(ML.mediaKindOf('audio/mp4', 'sound.bin'), 'audio');
  assert.equal(M.fileCheck('bad.exe', 1024).ok, false);

  assert.deepEqual(M.jobProgress(50, 100), { percent: 50, text: '50%', complete: false });
  assert.deepEqual(M.jobProgress(100, 100), { percent: 100, text: '100%', complete: true });
  assert.equal(M.jobProgress(0, 0).text, 'Waiting');

  assert.deepEqual(M.resumeOffset(50, 100), { offset: 50, restart: false });
  assert.deepEqual(M.resumeOffset(0, 100), { offset: 0, restart: true });
  assert.equal(M.nextJobStatus('failed', 'resume').status, 'running');
  assert.equal(M.nextJobStatus('paused', 'resume').ok, true);
});

test('Piece 54: document, spreadsheet, presentation and archive sharing', () => {
  assert.equal(M.fileCheck('report.pdf', 1024).ok, true);
  assert.equal(M.fileCheck('report.pdf', 1024).kind, 'document');
  assert.equal(M.fileCheck('letter.docx', 1024).ok, true);
  assert.equal(M.fileCheck('letter.docx', 1024).kind, 'document');
  assert.equal(M.fileCheck('sheet.xlsx', 1024).ok, true);
  assert.equal(M.fileCheck('sheet.xlsx', 1024).kind, 'document');
  assert.equal(M.fileCheck('slides.ppt', 1024).ok, true);
  assert.equal(M.fileCheck('slides.pptx', 1024).ok, true);
  assert.equal(M.fileCheck('bundle.zip', 1024).ok, true);
  assert.equal(M.fileCheck('bundle.zip', 1024).kind, 'archive');
  assert.equal(M.detectKind('bundle.zip'), 'archive');
});

test('Piece 54: download cancellation and job state', () => {
  assert.equal(M.nextJobStatus('running', 'cancel').ok, true);
  assert.equal(M.nextJobStatus('running', 'cancel').status, 'cancelled');
  assert.equal(M.nextJobStatus('done', 'cancel').ok, false);
  assert.equal(M.nextJobStatus('done', 'cancel').reason, 'This transfer is already finished');
});

test('Piece 54: media backup and media synchronization', () => {
  const manifest = S.backupManifest([
    { size_bytes: 1024 * 1024, created_at: '2026-12-01' },
    { size_bytes: 2 * 1024 * 1024, created_at: '2026-12-05' },
  ]);
  assert.equal(manifest.count, 2);
  assert.equal(manifest.totalMb, 3);
  assert.equal(manifest.newest, '2026-12-05');

  assert.equal(S.syncCursor([{ id: 'a', created_at: '2026-12-01' }, { id: 'b', created_at: '2026-12-09' }]), '2026-12-09');
  assert.equal(S.syncCursor([]), null);
});

test('Piece 54: key rotation, encrypted backup, recovery, forward secrecy and replay', () => {
  assert.equal(S.nextKeyVersion(3), 4);
  const now = new Date('2026-12-22T00:00:00Z');
  assert.equal(S.keyRotationDue('2026-12-10T00:00:00Z', now), false, 'rotation is not due before thirty days');
  assert.equal(S.keyRotationDue('2026-11-01T00:00:00Z', now), true, 'rotation is due after thirty days');
  assert.equal(S.keyRotationDue(null, now), true);

  const envelope = S.encryptedBackupEnvelope({ user_id: 'u1', created_at: '2026-12-22' });
  assert.equal(envelope.cipher, 'XChaCha20-Poly1305');
  assert.ok(envelope.fields.includes('message text'));
  const steps = S.recoverySteps();
  assert.equal(steps.length, 4);
  assert.match(steps.join(' '), /recovery code/);
  assert.match(steps.join(' '), /two factor/i);

  assert.equal(S.forwardSecrecyInfo().enabled, true);
  assert.match(S.forwardSecrecyInfo().text, /new key for every message/);
  assert.equal(S.replaySafe(['n1'], 'n2').ok, true);
  assert.equal(S.replaySafe(['n1'], 'n1').ok, false);
  assert.equal(S.replaySafe(['n1'], 'n1').reason, 'This message was already received');
  assert.equal(S.replaySafe([], '').ok, false);
});

test('Piece 54: presence activity indicator and alert texts', () => {
  assert.equal(S.activityIndicator({ recording: true }), 'Recording a voice note');
  assert.equal(S.activityIndicator({ uploading: true }), 'Sending a file');
  assert.equal(S.activityIndicator({ typing: true }), 'Typing');
  assert.equal(S.returnOnlineNotice({ return_online: true }, '2026-12-22T10:00:00Z', true, new Date('2026-12-22T12:00:00Z')), 'Is back online');
  assert.equal(S.returnOnlineNotice({ return_online: false }, null, true), null);
  assert.equal(S.statusChangeNotice({ status_change: true }, 'At work', 'Busy'), 'Status is now Busy');
  assert.equal(S.statusChangeNotice({ status_change: true }, 'Busy', 'Busy'), null);
});

test('route-style recording indicator shows recording a voice note', () => {
  assert.equal(S.activityIndicator({ recording: true }), 'Recording a voice note');
});

test('route-style sending indicator shows sending a file', () => {
  assert.equal(S.activityIndicator({ uploading: true }), 'Sending a file');
});

test('new batch user activity indicator', () => {
  assert.equal(S.activityIndicator({ typing: true }), 'Typing');
});

test('new batch contact groups', () => {
  const groups = C.duplicateGroups([{ phone_e164: '+1' } as any, { phone_e164: '+1' } as any]);
  assert.equal(groups.length, 1);
});

test('new batch contact return-online notification', () => {
  assert.equal(S.returnOnlineNotice({ return_online: true }, '2026-12-22T10:00:00Z', true, new Date('2026-12-22T12:00:00Z')), 'Is back online');
});

test('new batch contact status change alerts', () => {
  assert.equal(S.statusChangeNotice({ status_change: true }, 'At work', 'Busy'), 'Status is now Busy');
});

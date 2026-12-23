import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './voiceRoom';

test('voice room helpers: title and code', () => {
  assert.equal(V.isValidRoomTitle('Study group'), true);
  assert.equal(V.isValidRoomTitle('ab'), false);
  assert.equal(V.isValidRoomTitle('x'.repeat(61)), false);
  assert.equal(V.normalizeRoomTitle('  hi  '), '');
  assert.equal(V.isValidRoomCode('ABC123'), true);
  assert.equal(V.isValidRoomCode('abc123'), true);
  assert.equal(V.isValidRoomCode('AB'), false);
  assert.equal(V.makeRoomCode('study').length, V.ROOM_CODE_LENGTH);
  assert.equal(V.makeRoomCode('').length, V.ROOM_CODE_LENGTH);
});

test('voice room helpers: capacity and join', () => {
  assert.deepEqual(V.capacityForConnection(true), { capacity: 6, reason: null });
  const fb = V.capacityForConnection(false);
  assert.equal(fb.capacity, 4);
  assert.ok(fb.reason);

  const room: V.VoiceRoom = {
    code: 'ABC123', title: 't', hostId: 'h', capacity: 6,
    participants: [{ id: 'h', name: 'host', muted: false, handRaised: false, level: 0 }],
  };
  assert.equal(V.canJoin(room, 'u2').allowed, true);
  // fill to capacity
  const full: V.VoiceRoom = { ...room, participants: Array.from({ length: 6 }, (_, i) => ({ id: `u${i}`, name: `u${i}`, muted: false, handRaised: false, level: 0 })) };
  assert.equal(V.canJoin(full, 'new').allowed, false);
  assert.equal(V.canJoin(full, 'new').reason, 'Room is full');
  assert.equal(V.canJoin(full, 'u0').allowed, true); // rejoin
  assert.equal(V.canJoin(null, 'u').allowed, false);
  assert.equal(V.isHost(room, 'h'), true);
  assert.equal(V.isHost(room, 'u2'), false);
});

test('voice room helpers: mute rules, hand raise, active speaker', () => {
  const room: V.VoiceRoom = {
    code: 'ABC123', title: 't', hostId: 'h', capacity: 6,
    participants: [
      { id: 'h', name: 'host', muted: false, handRaised: false, level: 0.5 },
      { id: 'u2', name: 'u2', muted: false, handRaised: false, level: 0.8 },
    ],
  };
  assert.equal(V.canMute(room, 'h', 'u2'), true);
  assert.equal(V.canMute(room, 'u2', 'h'), false);
  assert.equal(V.canMute(room, 'u2', 'u2'), true);

  const hands = V.toggleHandRaise(new Set(), 'u2');
  assert.equal(hands.has('u2'), true);
  const hands2 = V.toggleHandRaise(hands, 'u2');
  assert.equal(hands2.has('u2'), false);

  assert.equal(V.activeSpeaker(room.participants), 'u2');
  const mutedRoom = V.setMuted(room, 'u2', true);
  assert.equal(V.activeSpeaker(mutedRoom.participants), 'h');

  const removed = V.removeParticipant(room, 'u2');
  assert.equal(removed.participants.length, 1);
});

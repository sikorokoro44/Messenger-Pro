import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from './btChat';

test('BT chat helpers: device name and address', () => {
  assert.equal(B.normalizeDeviceName('  Sam Phone  '), 'Sam Phone');
  assert.equal(B.normalizeDeviceName(''), 'Unknown device');
  assert.equal(B.normalizeDeviceName('x'.repeat(100)).length, 64);
  assert.equal(B.normalizeAddress('aa:bb:cc:dd:ee:ff'), 'AA:BB:CC:DD:EE:FF');
  assert.equal(B.normalizeAddress('not-an-address'), '');
  assert.equal(B.normalizeAddress(''), '');
});

test('BT chat helpers: packet framing', () => {
  const msg: B.BtMessage = { id: 'm1', from: 'sam', text: 'hi', ts: 1000 };
  const packet = B.encodePacket(msg);
  assert.equal(packet.endsWith(B.PACKET_DELIMITER), true);
  const decoded = B.decodePackets(packet + 'junk-without-delimiter');
  assert.equal(decoded.messages.length, 1);
  assert.equal(decoded.messages[0].id, 'm1');
  assert.equal(decoded.messages[0].text, 'hi');
  assert.equal(decoded.rest, 'junk-without-delimiter');
  // malformed chunk dropped
  const bad = B.decodePackets('not-json\n{"id":"m2","text":"ok","ts":1}\n');
  assert.equal(bad.messages.length, 1);
  assert.equal(bad.messages[0].id, 'm2');
  // empty buffer
  assert.deepEqual(B.decodePackets('').messages, []);
});

test('BT chat helpers: retry, queue and dedupe', () => {
  assert.equal(B.retryDelay(0), 500);
  assert.equal(B.retryDelay(1), 1000);
  assert.equal(B.retryDelay(10), 8000);
  assert.equal(B.retryDelay(-5), 500);

  const m1: B.BtMessage = { id: 'a', from: 'me', text: 'hi', ts: 1 };
  const m2: B.BtMessage = { id: 'b', from: 'me', text: 'yo', ts: 2 };
  let q = B.queueMessage([], m1);
  assert.equal(q.length, 1);
  q = B.queueMessage(q, m1); // dedupe
  assert.equal(q.length, 1);
  q = B.queueMessage(q, m2);
  assert.equal(q.length, 2);

  const flushed = B.flushQueue(q, true);
  assert.equal(flushed.toSend.length, 2);
  assert.equal(flushed.remaining.length, 0);
  const notFlushed = B.flushQueue(q, false);
  assert.equal(notFlushed.toSend.length, 0);
  assert.equal(notFlushed.remaining.length, 2);

  const seen = new Set<string>();
  assert.equal(B.isDuplicate(seen, 'x'), false);
  const seen2 = B.markSeen(seen, 'x');
  assert.equal(B.isDuplicate(seen2, 'x'), true);
  assert.equal(B.isDuplicate(seen2, ''), false);

  assert.deepEqual(B.chunkText('abcdef', 2), ['ab', 'cd', 'ef']);
  assert.deepEqual(B.chunkText('', 2), []);
  assert.match(B.makeMessageId('sam', 1000), /^sam-1000-/);
  assert.match(B.makeMessageId('', 1000), /^me-1000-/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { requestFullscreen } from './callVideo';

test('video full-screen mode calls requestFullscreen', () => {
  let called = false;
  const element = { requestFullscreen: () => { called = true; } };
  requestFullscreen(element);
  assert.equal(called, true);
});

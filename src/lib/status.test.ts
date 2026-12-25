import test from 'node:test';
import assert from 'node:assert/strict';
import { statusCropRect, statusLocationTag } from './status';

test('key 738 status cropping returns a crop rectangle', () => {
  const rect = statusCropRect('square', 100, 80);
  assert.ok(rect);
  assert.equal(rect.width, 80);
  assert.equal(rect.height, 80);
  // bad input
  assert.equal(statusCropRect('circle', 100, 80), null);
  assert.equal(statusCropRect('square', 0, 80), null);
});

test('key 740 status location tags builds a tag with consent', () => {
  const tag = statusLocationTag('Nairobi', true);
  assert.ok(tag);
  assert.equal(tag.label, 'Nairobi');
  // bad input: no consent
  assert.equal(statusLocationTag('Nairobi', false), null);
  // bad input: empty location
  assert.equal(statusLocationTag('   ', true), null);
});

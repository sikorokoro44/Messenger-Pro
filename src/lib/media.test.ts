import test from 'node:test';
import assert from 'node:assert/strict';
import { validateImageEdit, isGalleryMedia } from './media';

test('image cropping accepts a valid crop area', () => {
  const result = validateImageEdit({ crop: { x: 1, y: 2, w: 3, h: 4 } });
  assert.equal(result.ok, true);
  assert.deepEqual(result.edit.crop, { x: 1, y: 2, w: 3, h: 4 });
});

test('image cropping rejects an invalid crop area', () => {
  const result = validateImageEdit({ crop: { x: 1, y: 2, w: 0, h: 4 } });
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test('video gallery selection keeps image and video attachments', () => {
  assert.equal(isGalleryMedia('video/mp4'), true);
  assert.equal(isGalleryMedia('image/png'), true);
  assert.equal(isGalleryMedia('application/pdf'), false);
});

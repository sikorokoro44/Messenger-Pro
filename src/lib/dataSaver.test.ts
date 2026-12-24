import test from 'node:test';
import assert from 'node:assert/strict';
import { imageQualityForDataSaver, thumbnailLongEdgeForDataSaver } from './dataSaver';

test('low-data mode shrinks image quality and thumbnail', () => {
  assert.ok(imageQualityForDataSaver(true) < imageQualityForDataSaver(false));
  assert.ok(thumbnailLongEdgeForDataSaver(true) < thumbnailLongEdgeForDataSaver(false));
  assert.equal(thumbnailLongEdgeForDataSaver(true), 320);
  assert.equal(thumbnailLongEdgeForDataSaver(false), 640);
});

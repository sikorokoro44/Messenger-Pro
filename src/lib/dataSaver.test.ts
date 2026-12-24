import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultDataSaverEnabled,
  shouldSuggestDataSaver,
  shouldAutoDownloadMedia,
  imageQualityForDataSaver,
  thumbnailLongEdgeForDataSaver,
} from './dataSaver';

test('low-data mode is off on wifi and suggested on mobile data', () => {
  assert.equal(defaultDataSaverEnabled('wifi'), false);
  assert.equal(defaultDataSaverEnabled('cellular'), false);
  assert.equal(shouldSuggestDataSaver('wifi'), false);
  assert.equal(shouldSuggestDataSaver('cellular'), true);
  assert.equal(shouldAutoDownloadMedia({ dataSaverEnabled: false, connectionType: 'wifi', isWifi: true, autoDownloadOnWifi: true }), true);
  assert.equal(shouldAutoDownloadMedia({ dataSaverEnabled: false, connectionType: 'cellular', isWifi: false, autoDownloadOnWifi: true }), false);
  assert.ok(imageQualityForDataSaver(true) < imageQualityForDataSaver(false));
  assert.ok(thumbnailLongEdgeForDataSaver(true) < thumbnailLongEdgeForDataSaver(false));
  assert.equal(thumbnailLongEdgeForDataSaver(true), 320);
  assert.equal(thumbnailLongEdgeForDataSaver(false), 640);
});

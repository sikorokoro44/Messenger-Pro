import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compressImageFile,
  calculateImageDimensions,
  shouldCompressImage,
  passesOriginalImage,
} from './imageCompression';

test('image compression scales large dimensions under the long edge limit', () => {
  assert.deepEqual(calculateImageDimensions(3200, 2400, 1600), { width: 1600, height: 1200 });
});

test('image compression skips very small images', () => {
  assert.equal(shouldCompressImage('image/jpeg', 1000), false);
  assert.equal(shouldCompressImage('image/gif', 100000), false);
});

test('image quality selection keeps original only when unchanged', () => {
  assert.equal(passesOriginalImage('original', 0, 'original'), true);
  assert.equal(passesOriginalImage('low', 0, 'original'), false);
  assert.equal(passesOriginalImage('original', 90, 'original'), false);
});

test('image compression shrinks a large jpeg with mocked browser APIs', async () => {
  class FakeImage {
    onload: any = null;
    onerror: any = null;
    naturalWidth = 3200;
    naturalHeight = 2400;
    set src(_value: string) {
      setTimeout(() => this.onload && this.onload(), 0);
    }
  }

  const canvas = {
    width: 0,
    height: 0,
    getContext() {
      return { fillRect() {}, drawImage() {} };
    },
    toBlob(callback: (blob: Blob | null) => void) {
      callback(new Blob([new Uint8Array(100)], { type: 'image/jpeg' }));
    },
  };

  (global as any).Image = FakeImage;
  (global as any).URL = { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} };
  (global as any).document = { createElement: () => canvas };

  const file = new File([new Uint8Array(100000)], 'photo.jpg', { type: 'image/jpeg' });
  const result = await compressImageFile(file);
  assert.ok(result);
  assert.ok(result.compressedSize < result.originalSize);
  assert.ok(result.width <= 1600);
  assert.ok(result.height <= 1600);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePhoneNumber } from './phone';

test('route helper validatePhoneNumber', () => {
  assert.equal(validatePhoneNumber('+1', '4155550101').valid, true);
});
import test from 'node:test';
import assert from 'node:assert/strict';
import { ContactsView } from './ContactsView';

test('contacts component exists', () => {
  assert.equal(typeof ContactsView, 'function');
});
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatsWorkspace } from './ChatsWorkspace';

test('chat list component exists', () => {
  assert.equal(typeof ChatsWorkspace, 'function');
});
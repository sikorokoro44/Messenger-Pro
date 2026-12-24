import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { ChatsWorkspace } from './ChatsWorkspace';

const user = { id: 'u1', display_name: 'Me', phone_e164: '+26878601720' } as any;
const convs = [
  { id: 'c1', title: 'Mum', type: 'direct', members: [], last_message_body: 'hi', unread_count: 0, pinned: false, archived: false, muted: false, disappearing_ttl: 0, labels_json: '[]', last_message_at: new Date().toISOString() } as any,
];

test('camera image capture renders an environment capture input', () => {
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  (global as any).window = { localStorage: (global as any).localStorage };
  (global as any).fetch = async () => ({ ok: true, json: async () => ({}) });
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(ChatsWorkspace, {
        currentUser: user, conversations: convs, contacts: [], activeConversationId: 'c1',
        onSelectConversation: () => {}, onRefreshConversations: async () => {}, onStartCall: () => {},
        typingMap: {}, onSendTyping: () => {}, wsLastEventTs: 0,
      } as any)
    )
  );
  assert.ok(html.includes('capture="environment"'), 'camera capture input must be present');
  assert.ok(html.includes('accept="image/*,video/*"'), 'camera input must accept image and video');
});

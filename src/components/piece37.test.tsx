import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { ContactsView } from './ContactsView';
import { ChatsWorkspace } from './ChatsWorkspace';

const user = { id: 'u1', display_name: 'Me', phone_e164: '+26878601720' } as any;

test('piece37 key 131 add contact screen shows add a contact heading', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(ContactsView, {
        currentUser: user, contacts: [],
        onRefreshContacts: async () => {},
        onOpenDirectChat: async () => {},
        onStartCall: () => {},
      } as any)
    )
  );
  assert.ok(html.includes('Add a contact'), 'add contact heading must show');
});

test('piece37 key 202 start conversation screen shows new chat button', () => {
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  (global as any).window = { localStorage: (global as any).localStorage };
  const convs = [{ id: 'c1', title: 'Mum', type: 'direct', members: [], last_message_body: 'hi', unread_count: 0, pinned: false, archived: false, muted: false, disappearing_ttl: 0, labels_json: '[]', last_message_at: new Date().toISOString() } as any];
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(ChatsWorkspace, {
        currentUser: user, conversations: convs, contacts: [], activeConversationId: null,
        onSelectConversation: () => {}, onRefreshConversations: async () => {}, onStartCall: () => {},
        typingMap: {}, onSendTyping: () => {}, wsLastEventTs: 0,
      } as any)
    )
  );
  assert.ok(html.includes('New chat'), 'new chat button must show');
});

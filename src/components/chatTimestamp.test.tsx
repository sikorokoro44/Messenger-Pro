import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { ChatsWorkspace } from './ChatsWorkspace';
import { formatTime } from '../i18n/date';

test('chat message row shows timestamp', async () => {
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  (global as any).window = { localStorage: (global as any).localStorage };
  const now = new Date();
  const expected = formatTime(now);
  (global as any).fetch = async (url: any) => {
    const u = String(url);
    if (u.includes('/messages')) {
      return { ok: true, json: async () => ({ messages: [{ id: 'm1', body: 'hi there', created_at: now.toISOString(), sender_id: 'u1', sender_name: 'Me', edited_at: null, forwarded_from_id: null, pending_offline: false }] }) };
    }
    return { ok: true, json: async () => ({}) };
  };
  const user = { id: 'u1', display_name: 'Me', phone_e164: '+26878601720' } as any;
  const convs = [{ id: 'c1', title: 'Mum', type: 'direct', members: [], last_message_body: 'hi', unread_count: 0, pinned: false, archived: false, muted: false, disappearing_ttl: 0, labels_json: '[]', last_message_at: now.toISOString() } as any];
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(ChatsWorkspace, {
        currentUser: user, conversations: convs, contacts: [], activeConversationId: 'c1',
        onSelectConversation: () => {}, onRefreshConversations: async () => {}, onStartCall: () => {},
        typingMap: {}, onSendTyping: () => {}, wsLastEventTs: 0,
      } as any)
    )
  );
  assert.ok(html.includes(expected), `expected ${expected} in rendered html`);
});

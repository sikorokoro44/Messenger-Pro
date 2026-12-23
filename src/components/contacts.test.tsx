import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { ContactsView } from './ContactsView';

const user = { id: 'u1', display_name: 'Me', phone_e164: '+26878601720' } as any;
const contact = {
  contact_user_id: 'u2', phone_e164: '+26878111111', username: null,
  display_name: 'Thandi Dlamini', avatar_url: null, bio: '', status_text: '',
  presence_status: 'online', verified: false, public_key: '', last_login_at: new Date().toISOString(),
  last_seen_at: null, local_alias: null, notes: '', category: '', is_favorite: false,
  is_pinned: false, is_blocked: false,
} as any;
const blocked = { ...contact, contact_user_id: 'u3', display_name: 'Blocked Person', is_blocked: true } as any;

test('contacts screen shows a saved contact name', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(ContactsView, {
        currentUser: user, contacts: [contact],
        onRefreshContacts: async () => {},
        onOpenDirectChat: async () => {},
        onStartCall: () => {},
      })
    )
  );
  assert.ok(html.includes('Thandi Dlamini'), 'contact name must show');
});


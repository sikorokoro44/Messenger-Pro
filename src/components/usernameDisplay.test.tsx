import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { SettingsView } from './SettingsView';

const settings = {
  theme: 'light', accent_color: '#2563eb', font_size: 'md', density: 'comfortable', language: 'en',
  rtl_enabled: false, high_contrast: false, reduced_motion: false, low_data_mode: false,
  auto_download: 'wifi', chat_wallpaper: 'default', contacts_permission_granted: false,
  privacy: { last_seen: 'contacts', online_status: 'everyone', profile_photo: 'everyone', bio: 'everyone',
    read_receipts: true, typing_indicators: true, group_invites: 'contacts', phone_visibility: 'contacts',
    discoverable_by_phone: 'contacts', discoverable_by_contacts_match: true },
  notifications: { sound: true, vibration: true, preview_text: true, quiet_hours: false },
} as any;

test('username shows on profile screen and account summary', () => {
  const username = 'sipho123';
  const user = { id: 'u1', display_name: 'Me', username, phone_e164: '+26878601720' } as any;
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  (global as any).window = { localStorage: (global as any).localStorage };
  (global as any).fetch = async () => ({ ok: true, json: async () => ({}) });
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {}, initialTab: 'account',
      } as any)
    )
  );
  assert.ok(html.includes(username), 'username must show on profile screen');
});

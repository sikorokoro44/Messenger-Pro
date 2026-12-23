import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { SettingsView } from './SettingsView';

const user = { id: 'u1', display_name: 'Me', phone_e164: '+26878601720' } as any;
const settings = {
  theme: 'light', accent_color: '#2563eb', font_size: 'md', density: 'comfortable', language: 'en',
  rtl_enabled: false, high_contrast: false, reduced_motion: false, low_data_mode: false,
  auto_download: 'wifi', chat_wallpaper: 'default', contacts_permission_granted: false,
  privacy: { last_seen: 'contacts', online_status: 'everyone', profile_photo: 'everyone', bio: 'everyone',
    read_receipts: true, typing_indicators: true, group_invites: 'contacts', phone_visibility: 'contacts',
    discoverable_by_phone: 'contacts', discoverable_by_contacts_match: true },
  notifications: { sound: true, vibration: true, preview_text: true, quiet_hours: false },
} as any;

test('piece40 key 94 account privacy preferences screen shows last seen choices', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {}, initialTab: 'privacy',
      } as any)
    )
  );
  assert.ok(html.includes('Everyone'), 'everyone option must show');
  assert.ok(html.includes('Contacts Only'), 'contacts only option must show');
  assert.ok(html.includes('Nobody'), 'nobody option must show');
  assert.ok(html.includes('aria-label="last_seen"'), 'last seen selector must exist');
});

test('piece40 key 96 account language settings screen shows english and siswati', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {}, initialTab: 'language',
      } as any)
    )
  );
  assert.ok(html.includes('English'), 'english option must show');
  assert.ok(html.includes('siSwati'), 'siswati option must show');
  assert.ok(html.includes('aria-label="Interface language"'), 'interface language selector must exist');
});

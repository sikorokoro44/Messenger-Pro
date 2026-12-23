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

test('piece39 key 94 account privacy preferences screen shows privacy controls', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {},
      } as any)
    )
  );
  assert.ok(html.includes('Privacy Controls'), 'privacy controls must show');
});

test('piece39 key 96 account language settings screen shows language', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {},
      } as any)
    )
  );
  assert.ok(html.includes('Language'), 'language must show');
});

test('piece39 key 911 language selection screen shows language', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(SettingsView, {
        currentUser: user, settings, onUserUpdated: () => {}, onSettingsUpdated: () => {},
        onLogout: () => {}, onLogoutAll: () => {},
      } as any)
    )
  );
  assert.ok(html.includes('Language'), 'language must show');
});

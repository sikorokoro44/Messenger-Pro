import test, { before } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider, getDeviceLanguage, setDeviceLanguage } from '../i18n';
import { AuthFlow } from './AuthFlow';
import assert from 'node:assert/strict';
import {
  getDeviceLanguage,
  setDeviceLanguage,
  SUPPORTED_LANGS,
  getStoredUserLanguage,
  setStoredUserLanguage,
} from '../i18n';
import {
  defaultDataSaverEnabled,
  shouldSuggestDataSaver,
  imageQualityForDataSaver,
  thumbnailLongEdgeForDataSaver,
  shouldAutoDownloadMedia,
} from '../lib/dataSaver';

const store = new Map<string, string>();

before(() => {
  (global as any).window = {
    localStorage: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };
});

test('language selection follows the device language with no saved user language', () => {
  // No saved language yet: the app falls back to the default language.
  assert.equal(store.has('mp_device_language'), false);
  assert.equal(getDeviceLanguage(), 'en');
  // A user with no stored per-account language gets no override.
  assert.equal(getStoredUserLanguage('u_lang_test'), null);
  // The user picks siSwati in the language screen.
  assert.ok(SUPPORTED_LANGS.includes('ss'));
  setDeviceLanguage('ss');
  assert.equal(store.get('mp_device_language'), 'ss');
  assert.equal(getDeviceLanguage(), 'ss');
  // A per-account choice is kept separately from the device language.
  setStoredUserLanguage('u_lang_test', 'ss');
  assert.equal(getStoredUserLanguage('u_lang_test'), 'ss');
  assert.equal(getDeviceLanguage(), 'ss');
});

test('low-data mode is off on wifi and suggested on mobile data', () => {
  assert.equal(defaultDataSaverEnabled('wifi'), false);
  assert.equal(defaultDataSaverEnabled('cellular'), false);
  assert.equal(shouldSuggestDataSaver('cellular'), true);
  assert.equal(shouldSuggestDataSaver('wifi'), false);
  // Turning it on lowers photo quality and thumbnail size.
  assert.ok(imageQualityForDataSaver(true) < imageQualityForDataSaver(false));
  assert.equal(thumbnailLongEdgeForDataSaver(true), 320);
  assert.equal(thumbnailLongEdgeForDataSaver(false), 640);
  // With it on, media does not auto-download, even over wifi.
  assert.equal(
    shouldAutoDownloadMedia({
      dataSaverEnabled: true,
      connectionType: 'wifi',
      isWifi: true,
      autoDownloadOnWifi: true,
    }),
    false
  );
});

test('language selection follows the device language with no saved user language', () => {
  const store: Record<string, string> = {};
  (global as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
  (global as any).window = { localStorage: (global as any).localStorage, navigator: { language: 'ss' } };
  setDeviceLanguage('ss');
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: getDeviceLanguage(), onLanguageChange: () => {} } as any,
      React.createElement(AuthFlow, { onAuthenticated: () => {} } as any)
    )
  );
  assert.ok(html.includes('value="ss"'), 'the select must follow the device language');
});

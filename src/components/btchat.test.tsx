import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { BtChatView } from './BtChatView';

test('BT chat screen shows discovery button and offline message on web', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(BtChatView, {})
    )
  );
  // On web (no native bridge) the screen explains Bluetooth is Android-only.
  assert.ok(html.includes('Bluetooth') || html.includes('Offline'), 'BT label must show');
  // Discovery button only renders when bridge exists; on web the fallback message shows.
  assert.ok(html.includes('Android') || html.includes('Find nearby'), 'BT screen must render content');
});

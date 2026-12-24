import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider, getDeviceLanguage, setDeviceLanguage } from '../i18n';
import { AuthFlow } from './AuthFlow';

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

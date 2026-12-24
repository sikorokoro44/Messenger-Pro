import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthFlow } from './AuthFlow';

test('language selection screen shows language options', () => {
  (global as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  (global as any).window = { localStorage: (global as any).localStorage, navigator: { language: 'en-US' } };
  const html = renderToStaticMarkup(React.createElement(AuthFlow, { onAuthenticated: () => {} } as any));
  assert.ok(html.includes('English'), 'English option must show');
  assert.ok(html.includes('siSwati'), 'siSwati option must show');
});

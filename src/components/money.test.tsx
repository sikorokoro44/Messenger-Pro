import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { MoneyView } from './MoneyView';
import { AirtimeView } from './AirtimeView';

test('money screen shows MoMo amount box and request button', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(MoneyView, {})
    )
  );
  assert.ok(html.includes('MoMo money request') || html.includes('MoMo'), 'MoMo label must show');
  assert.ok(html.includes('Amount'), 'amount box must show');
  assert.ok(html.includes('Request money') || html.includes('Send money'), 'request/send button must show');
  assert.ok(html.includes('Airtime'), 'airtime tab must show');
});

test('money screen shows airtime network names', () => {
  // render with airtime tab by clicking is not possible in static markup; check MoMo tab default contains MTN via airtime? Instead render AirtimeView directly.
  const html2 = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(AirtimeView, {})
    )
  );
  assert.ok(html2.includes('MTN Eswatini'), 'MTN network name must show');
  assert.ok(html2.includes('Eswatini Mobile'), 'Eswatini Mobile network name must show');
  assert.ok(html2.includes('Open USSD'), 'USSD button must show');
});

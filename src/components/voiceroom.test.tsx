import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../i18n';
import { VoiceRoomView } from './VoiceRoomView';

const user = { id: 'u1', display_name: 'Me' } as any;

test('voice room screen shows create-room button and join-by-code box', () => {
  const html = renderToStaticMarkup(
    React.createElement(LanguageProvider, { language: 'en', onLanguageChange: () => {} } as any,
      React.createElement(VoiceRoomView, { currentUser: user })
    )
  );
  assert.ok(html.includes('Create room'), 'create-room button must show');
  assert.ok(html.includes('Join by code') || html.includes('Join'), 'join-by-code box must show');
  assert.ok(html.includes('Live voice rooms'), 'room title must show');
});

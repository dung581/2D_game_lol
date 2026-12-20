import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameModals } from '../src/components/GameModals';

test('pause menu only offers resume and main menu; restart is absent', () => {
  const markup = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'PAUSED', activeModal: null,
  } as ComponentProps<typeof GameModals>));
  assert.match(markup, /Tiếp Tục/);
  assert.match(markup, /Về Màn Hình Chính/);
  assert.doesNotMatch(markup, /Chơi Lại/i);
});

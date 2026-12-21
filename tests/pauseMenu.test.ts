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

test('pause settings keep melee targeting but audio settings only exist in the speaker dialog', () => {
  const paused = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'PAUSED', activeModal: null,
  } as ComponentProps<typeof GameModals>));
  assert.match(paused, /Khóa mục tiêu cận chiến/);
  assert.match(paused, /Tab chọn địch trên màn hình[\s\S]*?data-target-reticle-preview=""[^>]*target-reticle\.webp/);
  assert.doesNotMatch(paused, /Âm lượng game|Hiệu ứng \(SFX\)|Giọng tướng|Tắt tiếng tất cả/);
  const audio = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'PLAYING', activeModal: 'AUDIO',
  } as ComponentProps<typeof GameModals>));
  assert.match(audio, /game-audio-dialog/);
  for (const label of ['Âm lượng game', 'Hiệu ứng (SFX)', 'Giọng tướng', 'Tắt tiếng tất cả']) {
    assert.ok(audio.includes(label), label);
  }
});

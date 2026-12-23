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

test('title and pause share the same organized audio and control settings', () => {
  const paused = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'PAUSED', activeModal: null,
  } as ComponentProps<typeof GameModals>));
  assert.match(paused, /aria-haspopup="dialog"[^>]*>.*Cài đặt/);
  assert.doesNotMatch(paused, /Âm lượng game|Khóa mục tiêu cận chiến/);
  const settings = (gameState: 'TITLE_MENU' | 'PAUSED') => renderToStaticMarkup(createElement(GameModals, {
    gameState, activeModal: 'AUDIO',
  } as ComponentProps<typeof GameModals>));
  const title = settings('TITLE_MENU');
  assert.equal(settings('PAUSED'), title);
  assert.match(title, /aria-labelledby="settings-audio"/);
  assert.match(title, /aria-labelledby="settings-controls"/);
  assert.match(title, /data-target-reticle-preview=""[^>]*target-reticle\.webp/);
  for (const label of ['Âm lượng game', 'Hiệu ứng (SFX)', 'Giọng tướng', 'Tắt tiếng tất cả', 'Phím điều khiển']) {
    assert.ok(title.includes(label), label);
  }
});

test('settings use three accessible tabs; only audio is initially visible and switches remain available',()=>{
  const markup=renderToStaticMarkup(createElement(GameModals,{
    gameState:'TITLE_MENU',activeModal:'AUDIO',meleeTargeting:true,autoAttackOnFocus:true,
  } as ComponentProps<typeof GameModals>));
  assert.equal((markup.match(/role="tab"/g)??[]).length,3);
  assert.match(markup,/id="settings-audio" role="tab"[^>]*aria-selected="true"/);
  assert.match(markup,/id="settings-combat" role="tab"[^>]*aria-selected="false"/);
  assert.match(markup,/id="settings-controls" role="tab"[^>]*aria-selected="false"/);
  assert.match(markup,/id="settings-panel-combat"[^>]*hidden=""/);
  assert.match(markup,/id="settings-panel-controls"[^>]*hidden=""/);
  assert.doesNotMatch(markup,/id="settings-panel-audio"[^>]*hidden/);
  assert.match(markup,/aria-label="Khóa mục tiêu cận chiến"[^>]*checked/);
  assert.match(markup,/aria-label="Tự đánh khi đổi mục tiêu"[^>]*checked/);
});

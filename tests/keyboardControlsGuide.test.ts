import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameModals } from '../src/components/GameModals';
import { KeyboardControlsGuide } from '../src/components/KeyboardControlsGuide';

test('pause settings show actual navigation, combat and menu bindings without duplicate audio settings', () => {
  const html = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'PAUSED', activeModal: null,
  } as ComponentProps<typeof GameModals>));
  assert.match(html, /Phím điều khiển/);
  for (const label of ['Di chuyển trái / phải', 'Rơi qua sàn', 'Đánh thường', 'Tường Gió', 'bình máu Poro',
    'F / Enter', 'Mở cửa hàng', 'Bản đồ Runeterra', 'Túi đồ và nâng bình máu', 'Tạm dừng / tiếp tục']) {
    assert.ok(html.includes(label), label);
  }
  assert.doesNotMatch(html, /1\/2\/3|Âm lượng game/);
});

test('the list shows the selected champion skills', () => {
  const yone = renderToStaticMarkup(createElement(KeyboardControlsGuide, { champion: 'yone' }));
  const shen = renderToStaticMarkup(createElement(KeyboardControlsGuide, { champion: 'shen' }));
  assert.match(yone, /Trảm Hồn/);
  assert.doesNotMatch(yone, /Tường Gió/);
  assert.match(shen, /Chiến đấu · Shen/);
  assert.doesNotMatch(shen, /Trảm Hồn/);
});

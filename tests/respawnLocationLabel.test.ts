import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameModals } from '../src/components/GameModals';
import type { RegionId } from '../src/game/types';

function renderDefeat(unlockedRegions: RegionId[], devDuel = false, regionId?: RegionId) {
  return renderToStaticMarkup(createElement(GameModals, {
    gameState: 'GAME_OVER', activeModal: null,
    hud: { champion: 'yasuo', level: 1, totalKills: 0, gold: 0, devDuel, unlockedRegions, regionId },
  } as ComponentProps<typeof GameModals>));
}

test('defeat screen names the actual unlocked Story checkpoint', () => {
  const ravine = renderDefeat(['wasteland_prologue']);
  assert.match(ravine, /Hồi Sinh Tại Đèo Gió/);
  assert.match(ravine, /Đèo Gió Hoang Vắng/);
  assert.doesNotMatch(ravine, /Hồi Sinh Tại Làng/);
  assert.match(renderDefeat(['wasteland_prologue', 'ionia_village']), /Hồi Sinh Tại Làng/);
  assert.match(renderDefeat(['ionia_village'], true), /Đấu lại/);
});

test('ravine defeat offers a fresh attempt even when the Village is unlocked', () => {
  const html = renderDefeat(['wasteland_prologue', 'ionia_village'], false, 'wasteland_prologue');
  assert.match(html, /Thử Lại Đèo Gió/);
  assert.match(html, /cấp độ, kinh nghiệm và trang bị/);
  assert.doesNotMatch(html, /Hồi Sinh Tại Làng/);
});

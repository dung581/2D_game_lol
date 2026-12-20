import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameModals } from '../src/components/GameModals';
import type { RegionId } from '../src/game/types';

function renderDefeat(unlockedRegions: RegionId[], devDuel = false) {
  return renderToStaticMarkup(createElement(GameModals, {
    gameState: 'GAME_OVER', activeModal: null,
    hud: { champion: 'yasuo', level: 1, totalKills: 0, gold: 0, devDuel, unlockedRegions },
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

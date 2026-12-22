import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialSave } from '../src/game/save';
import { REGIONS, ENEMY_TEMPLATES } from '../src/game/worldData';
import { getAtakhanTracePosition, hasPendingAtakhanTrace, ATAKHAN_LEGACY_KIND } from '../src/game/systems/atakhanStory';
import { completeCurrentQuest, tryInteract } from '../src/game/systems/quests';
import { soundFX } from '../src/game/audio';

test('old Noxus saves keep their access and earlier visits do not show the trace', () => {
  const save = createInitialSave();
  save.currentRegion = 'ionia_forest';
  save.questIndex = 2;
  save.bossesDefeated.push(ATAKHAN_LEGACY_KIND);
  assert.equal(hasPendingAtakhanTrace(save), false);
  save.questIndex = 3;
  assert.equal(hasPendingAtakhanTrace(save), true);
  assert.equal(getAtakhanTracePosition(REGIONS.ionia_forest, save, true), null);
  save.unlockedRegions.push('noxus_bastion');
  assert.equal(hasPendingAtakhanTrace(save), false);
  assert.equal(getAtakhanTracePosition(REGIONS.ionia_forest, save, false), null);
  assert.match(ENEMY_TEMPLATES[ATAKHAN_LEGACY_KIND].name, /Atakhan/);
});

test('defeating Yone early still counts when the wisp objective is completed later', () => {
  const muted = soundFX.isMuted(); soundFX.setMuted(true);
  try {
    const save = createInitialSave();
    save.currentRegion = 'ionia_forest';
    save.questIndex = 1;
    save.bossesDefeated.push('boss_yone');
    const noop = () => {};
    const ctx = { save, player: { x: 0, y: 0, h: 64, w: 44 }, floatingTexts: [], particles: [],
      recalcPlayerStats: noop, showBanner: noop, persistSave: noop, victoryShownOnce: false } as any;
    completeCurrentQuest(ctx);
    assert.equal(save.questIndex, 3);
    assert.equal(hasPendingAtakhanTrace(save), false);
    assert.equal(save.unlockedRegions.includes('ionia_wind_temple'), true);
  } finally { soundFX.setMuted(muted); }
});


test('a saved interrupted escape can finish from the trace without refighting Atakhan', () => {
  const save = createInitialSave();
  save.currentRegion = 'ionia_forest';
  save.questIndex = 3;
  save.bossesDefeated.push(ATAKHAN_LEGACY_KIND);
  const trace = getAtakhanTracePosition(REGIONS.ionia_forest, save, false)!;
  const noop = () => {};
  const ctx = { time: 0, save, player: { x: trace.x - 20, y: trace.y - 60, h: 60, w: 40 },
    dev: { isDevMode: false }, enemies: [], showBanner: noop, persistSave: noop, emitHud: noop } as any;
  tryInteract(ctx);
  assert.equal(save.unlockedRegions.includes('ionia_wind_temple'), true);
  tryInteract(ctx);
  assert.equal(save.unlockedRegions.filter((id) => id === 'ionia_wind_temple').length, 1);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundFX } from '../src/game/audio';
import { YasuoGameEngine } from '../src/game/engine';
import { computeOutgoingDamage } from '../src/game/systems/combat';

test('disabling random crit works even with R buff active and a winning roll', () => {
  const hit = {
    rawDamage: 100, hitType: 'skill' as const, armorPenActive: true,
    randomValue: 0, attackerLevel: 30, allowRandomCrit: false,
  };
  assert.equal(computeOutgoingDamage({ ...hit, forceCrit: false }).finalDamage, 120);
  assert.equal(computeOutgoingDamage({ ...hit, forceCrit: true }).finalDamage, 156);
});

test('Dev player Yasuo lands three non-critical R slashes and one critical finisher', () => {
  const previousWindow = (globalThis as any).window, previousImage = (globalThis as any).Image;
  const previousRandom = Math.random;
  const previousMuted = soundFX.isMuted();
  const noop = () => {};
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  let engine: any;
  try {
    Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
    soundFX.setMuted(true);
    // Every normal roll would succeed. The first three R hits must still never crit.
    Math.random = () => 0;
    engine = new YasuoGameEngine(canvas as any, {
      onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop,
    });
    engine.startDevMode();
    engine.selectDevUnit('dummy');
    engine.setDevConfig({ level: 30, enemyAiActive: false });
    engine.setDevPanelOpen(false);
    const state = engine.state;
    const target = state.enemies[0];
    assert.ok(target.isDummy);
    target.x = state.player.x + 95;
    target.y = state.player.y - 40;
    target.onGround = false;
    target.airborneTimer = 0.75;
    target.knockedUpAt = state.time;
    engine.triggerSkillFromUi('R');
    assert.ok(state.player.ultTimer > 0);
    for (let i = 0; i < 128; i++) engine.update(1 / 120);

    const hits = state.dev.damageLogs
      .filter((hit: { sourceName: string }) => hit.sourceName.includes('R Đòn'))
      .slice().reverse();
    assert.deepEqual(hits.map((hit: { note: string }) => hit.note), ['Thường', 'Thường', 'Thường', 'Chí mạng']);
    assert.deepEqual(hits.map((hit: { finalDamage: number }) => hit.finalDamage), [71, 71, 88, 172]);
  } finally {
    engine?.destroy();
    Math.random = previousRandom;
    soundFX.setMuted(previousMuted);
    Object.assign(globalThis, { window: previousWindow, Image: previousImage });
  }
});

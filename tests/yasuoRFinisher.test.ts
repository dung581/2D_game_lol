import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundFX } from '../src/game/audio';
import { YasuoGameEngine } from '../src/game/engine';
import { getLastBreathTargets } from '../src/game/champions/yasuo';
import { LAST_BREATH } from '../src/game/worldData';
import { computeOutgoingDamage, damagePlayer } from '../src/game/systems/combat';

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
    state.player.resource.current=70;
    engine.triggerSkillFromUi('R');
    assert.equal(state.yone.shield,0,'invalid R does not grant shield');
    assert.equal(state.player.resource.current,70);
    assert.equal(LAST_BREATH.range,400);
    target.x = state.player.x + 395;
    target.y = state.player.y - 40;
    target.onGround = false;
    target.airborneTimer = 0.75;
    target.knockedUpAt = state.time;
    state.player.facing = -1;
    state.cameraX = target.x + target.w + 20; // deliberately outside viewport
    assert.deepEqual(getLastBreathTargets(state),[target]);
    target.x += 60;
    assert.deepEqual(getLastBreathTargets(state),[]);
    target.x -= 60;
    state.player.resource.current=100;
    state.yone.shield=Math.round(state.player.maxHp*.03);
    engine.triggerSkillFromUi('R');
    assert.ok(state.player.ultTimer > 0);
    assert.equal(state.player.facing,1);
    assert.equal(state.yone.shield,Math.round(state.player.maxHp*.04));
    assert.equal(state.player.resource.current,100);
    assert.ok(Math.abs(state.yone.shieldTimer-(.96+1))<1e-7);
    for(let i=0;i<240&&state.player.ultTimer>0;i++)engine.update(1/120);
    assert.equal(state.player.ultTimer,0);
    assert.ok(state.yone.shieldTimer>.98&&state.yone.shieldTimer<=1);
    assert.equal(state.yone.shield,Math.round(state.player.maxHp*.04));
    for(let i=0;i<160&&state.yone.shieldTimer>0;i++)engine.update(1/120);
    assert.equal(state.yone.shield,Math.round(state.player.maxHp*.03),'unused R shield downgrades to the ordinary prepared shield');
    assert.equal(state.player.resource.current,100);
    assert.equal(state.yone.shieldTimer,0);


    const hits = state.dev.damageLogs
      .filter((hit: { sourceName: string }) => hit.sourceName.includes('R Đòn'))
      .slice().reverse();
    assert.deepEqual(hits.map((hit: { note: string }) => hit.note), ['Thường', 'Thường', 'Thường', 'Chí mạng']);
    assert.deepEqual(hits.map((hit: { finalDamage: number }) => hit.finalDamage), [71, 71, 88, 172]);
    // An actual hit after R consumes the prepared passive exactly once.
    state.player.invulnTimer=0;
    const normalShield=state.yone.shield;
    assert.equal(damagePlayer(state,5,'skill','Test','normal','true'),0);
    assert.equal(state.player.resource.current,0);
    assert.equal(state.yone.shield,normalShield-5);
    assert.equal(state.yone.shieldTimer,1.25);
    // R refills Flow even from zero. Ignored hits must not consume it.
    target.x=state.player.x+80;target.y=state.player.y-25;target.onGround=false;
    target.airborneTimer=.75;target.knockedUpAt=state.time;target.stunnedUntilLanding=false;
    state.player.cdR=0;
    engine.triggerSkillFromUi('R');
    assert.ok(state.player.ultTimer>0);
    assert.equal(state.player.resource.current,100);
    const rShield=state.yone.shield;
    assert.equal(damagePlayer(state,5,'skill','Test','normal','true'),null);
    assert.equal(state.player.resource.current,100);assert.equal(state.yone.shield,rShield);
    for(let i=0;i<240&&state.player.ultTimer>0;i++)engine.update(1/120);
    state.player.invulnTimer=0;
    assert.equal(damagePlayer(state,5,'skill','Test','normal','true'),0);
    assert.equal(state.player.resource.current,0);
    assert.equal(state.yone.shield,rShield-5);
    for(let i=0;i<160&&state.yone.shieldTimer>0;i++)engine.update(1/120);
    assert.equal(state.yone.shield,0,'a used R shield does not prepare a second shield');
  } finally {
    engine?.destroy();
    Math.random = previousRandom;
    soundFX.setMuted(previousMuted);
    Object.assign(globalThis, { window: previousWindow, Image: previousImage });
  }
});

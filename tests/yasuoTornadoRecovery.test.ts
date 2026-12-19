import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundFX } from '../src/game/audio';
import { YasuoGameEngine } from '../src/game/engine';

test('player tornado spawns immediately but cannot be animation-cancelled into W/E/R', () => {
  const oldWindow = globalThis.window, oldImage = globalThis.Image;
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  const e: any = new YasuoGameEngine(canvas as any, {
    onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop,
  });
  try {
    e.startDevMode();
    e.selectDevUnit('yasuo');
    e.selectDevUnit('dummy');
    e.setDevConfig({ level: 30, enemyAiActive: false, noCooldown: true, godMode: false });
    e.setDevPanelOpen(false);
    const s = e.state;
    s.player.qStacks = 2;
    s.player.qStackTimer = 8;
    e.triggerSkillFromUi('Q');
    assert.equal(s.tornadoes.length, 1);
    assert.equal(s.player.attackAnimTimer, 0.25);
    for (const k of ['W', 'E', 'R'] as const) e.triggerSkillFromUi(k);
    assert.equal(s.windWalls.length, 0);
    assert.equal(s.player.dashingTimer, 0);
    assert.equal(s.player.ultTimer, 0);
    for (let i = 0; i < 31; i++) e.update(1 / 120);
    e.triggerSkillFromUi('W');
    assert.equal(s.windWalls.length, 1);
  } finally {
    e.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: oldWindow, Image: oldImage });
  }
});

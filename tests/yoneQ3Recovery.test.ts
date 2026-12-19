import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundFX } from '../src/game/audio';
import { tryBasicAttackYone } from '../src/game/champions/yoneCombat';
import { YasuoGameEngine } from '../src/game/engine';

test('Yone Q3 recovery blocks attacks and spells after the normal action ends', () => {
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
    e.selectDevUnit('yone');
    e.selectDevUnit('dummy');
    e.setDevConfig({ level: 30, enemyAiActive: false, noCooldown: true, godMode: false });
    e.setDevPanelOpen(false);
    const s = e.state;
    s.enemies[0].x = s.player.x + 100;
    s.player.qStacks = 2;
    s.player.qStackTimer = 8;
    e.triggerSkillFromUi('Q');
    assert.equal(s.yone.action?.kind, 'q3');
    const dt = 1 / 120;
    for (let i = 0; i < 120 && s.yone.q3Recovery === 0; i++) e.update(dt);
    assert.ok(s.yone.q3Recovery >= 0.25 - dt);
    for (let i = 0; i < 120 && s.yone.action; i++) e.update(dt);
    assert.equal(s.yone.action, null);
    assert.ok(s.yone.q3Recovery > 0);
    tryBasicAttackYone(s);
    for (const key of ['W', 'E', 'R'] as const) e.triggerSkillFromUi(key);
    assert.equal(s.yone.action, null);
    for (let i = 0; i < 31; i++) e.update(dt);
    e.triggerSkillFromUi('W');
    assert.equal(s.yone.action?.kind, 'w');
  } finally {
    e.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: oldWindow, Image: oldImage });
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { getYoneWHitFrame, YONE_W_HIT_LIFETIME } from '../src/game/champions/yoneWHitEffect';
import type { GameEngineContext } from '../src/game/systems/context';

test('W impact uses all six non-overlapping frames of the supplied sheet', () => {
  const rects = Array.from({ length: 6 }, (_, i) => getYoneWHitFrame(YONE_W_HIT_LIFETIME * (1 - (i + .5) / 6)));
  assert.equal(rects[0].sx, 0);
  assert.equal(rects.at(-1)!.sx + rects.at(-1)!.w, 2048);
  rects.slice(1).forEach((frame, index) => {
    assert.equal(frame.sx, rects[index].sx + rects[index].w);
    assert.equal(frame.h, 344);
  });
});

test('Yone W adds one impact per enemy hit, and no impact on a whiff', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousImage = Object.getOwnPropertyDescriptor(globalThis, 'Image');
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as unknown as HTMLCanvasElement;
  try {
    for (const expectHits of [false, true]) {
      const engine = new YasuoGameEngine(canvas, { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
      try {
        engine.startDevMode();
        engine.selectDevUnit('yone');
        engine.selectDevUnit('dummy');
        engine.setDevConfig({ enemyAiActive: false });
        engine.setDevPanelOpen(false);
        const internal = engine as unknown as { state: GameEngineContext; update: (dt: number) => void };
        const state = internal.state;
        const p = state.player;
        p.facing = 1;
        const enemy = state.enemies[0];
        enemy.x = p.x + (expectHits ? 63 : 420);
        enemy.y = p.y + p.h - enemy.h;
        const next = { ...enemy, uid: enemy.uid + 1000, x: enemy.x + 28, dummyHealth: enemy.dummyHealth && { ...enemy.dummyHealth } };
        state.enemies = [enemy, next];
        engine.triggerSkillFromUi('W');
        const arcs = () => state.slashArcs.filter(effect => effect.kind === 'yone_w_hit');
        for (let i = 0; i < 16; i++) internal.update(1/120);
        assert.equal(arcs().length, 0, 'before hit moment');
        for (let i = 0; i < 20; i++) internal.update(1/120);
        assert.deepEqual(arcs().map(effect => effect.target), expectHits ? [enemy, next] : []);
        for (let i = 0; i < 60; i++) internal.update(1/120);
        assert.equal(arcs().length, 0, 'effect expired');
      } finally { engine.destroy(); }
    }
  } finally {
    soundFX.setMuted(muted);
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else Reflect.deleteProperty(globalThis, 'window');
    if (previousImage) Object.defineProperty(globalThis, 'Image', previousImage); else Reflect.deleteProperty(globalThis, 'Image');
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import type { GameEngineContext } from '../src/game/systems/context';
import { soundFX } from '../src/game/audio';
import { updateIonianBot } from '../src/game/champions/ionianBot';

test('trained Shen prioritizes a safe gap-close in Dev but keeps the old campaign opener', () => {
  const before = { window: globalThis.window, Image: globalThis.Image };
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, {
    window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop },
    Image: class {},
  });
  soundFX.setMuted(true);
  const engine = new YasuoGameEngine(
    { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as unknown as HTMLCanvasElement,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop },
  );
  const { state: ctx } = engine as unknown as { state: GameEngineContext };
  try {
    for (const [dev, opener] of [[true, 'e'], [false, 'r']] as const) {
      engine.startDevMode();
      engine.selectDevUnit('shen_bot');
      Object.assign(ctx.dev, { isDevMode: dev, panelOpen: false });
      const e = ctx.enemies[0];
      assert.ok(e.bot);
      e.onGround = true;
      ctx.player.onGround = true;
      ctx.player.x = e.x + e.w / 2 + 150 - ctx.player.w / 2;
      ctx.player.y = e.y + e.h - ctx.player.h;
      ctx.player.invulnTimer = 0;
      e.bot.thinkDelay = 0;
      updateIonianBot(ctx, e, e.bot, 'shen', 1 / 60);
      assert.equal(e.bot.ionian?.cast?.move, opener);
    }
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, before);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damagePlayer } from '../src/game/systems/combat';
import { updateProjectiles } from '../src/game/systems/projectiles';
import { selectDevUnit, startDevMode } from '../src/game/systems/devSandbox';
import { tryBasicAttackAllyChampion, tryCastAllyChampionSkill, updateAllyChampionCombat } from '../src/game/champions/ioniaAlliesCombat';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';

function withDevEngine(run: (engine: any, state: any) => void) {
  const windowBefore = globalThis.window;
  const imageBefore = globalThis.Image;
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, {
    window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop },
    Image: class {},
  });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine(
    { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop },
  );
  try {
    startDevMode(engine.state);
    engine.state.dev.noCooldown = false;
    run(engine, engine.state);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
  }
}

test('Dev Mode switches cleanly between Karma, Shen, and Irelia with proper HUD state', () => {
  withDevEngine((_engine, state) => {
    for (const champ of ['karma', 'shen', 'irelia'] as const) {
      selectDevUnit(state, champ);
      const hud = buildHudSnapshot(state);
      assert.equal(state.getChampion(), champ);
      assert.equal(hud.champion, champ);
      assert.equal(hud.devSelectedUnit, champ);
      assert.ok(state.enemies.filter((e: any) => !e.dead).length >= 1);
      assert.ok(hud.maxCdQ > 0 && hud.maxCdW > 0 && hud.maxCdE > 0 && hud.maxCdR > 0);
    }

    // Switching back to Yasuo resets ally champion state
    selectDevUnit(state, 'karma');
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    selectDevUnit(state, 'yasuo');
    assert.equal(state.allyChampion.karmaMantra, false);
    assert.equal(state.getChampion(), 'yasuo');
  });
});

test('Karma kit: ranged basic bolt, R Mantra empowers Q splash, W root+heal, and E shield+boost', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    state.enemies = [];
    selectDevUnit(state, 'karma');
    const dummy = state.enemies[0];
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    // Basic bolt hits dummy
    const beforeDealt = state.dev.totalDamageDealt;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles.filter((p: any) => p.fromPlayer).length, 1);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeDealt);

    // R -> Q Mantra explosion
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    const beforeQ = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.allyChampion.karmaMantra, false);
    const orb = state.projectiles.find((p: any) => p.fromPlayer);
    assert.ok(orb && orb.splashRadius >= 120);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeQ);

    // R -> W root + heal
    state.player.hp = Math.floor(state.player.maxHp * 0.5);
    const hpBeforeW = state.player.hp;
    state.player.cdR = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.ok(state.player.hp > hpBeforeW, 'Mantra W should heal Karma');
    assert.ok(dummy.suspendedTimer > 0, 'W should suspend/root target');

    // E shield + move speed boost
    tryCastAllyChampionSkill(state, 'E');
    assert.ok(state.yone.shield > 0);
    assert.ok(state.allyChampion.moveBoostTimer > 0);
  });
});

test('Shen kit: Q empowers basics, W dome blocks projectiles and basic attacks, E dashes, R shields+AoE', () => {
  withDevEngine((_engine, state) => {
    state.enemies = [];
    selectDevUnit(state, 'shen');
    const dummy = state.enemies[0];
    assert.equal(dummy.isDummy, true);
    dummy.x = state.player.x + 56;
    dummy.y = state.player.y;
    state.player.facing = 1;

    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.allyChampion.shenEmpowerStacks, 3);
    tryBasicAttackAllyChampion(state);
    assert.equal(state.allyChampion.shenEmpowerStacks, 2);

    // W dome blocks basic melee damage and enemy projectiles
    tryCastAllyChampionSkill(state, 'W');
    assert.ok(state.allyChampion.shenDomeTimer > 0);
    const blocked = damagePlayer(state, 100, 'basic', 'Test');
    assert.equal(blocked, 0);

    state.projectiles.push({
      x: state.player.x + 40,
      y: state.player.y + 30,
      vx: -200,
      vy: 0,
      radius: 8,
      damage: 80,
      color: '#f87171',
      glowColor: '#ef4444',
      fromPlayer: false,
      life: 1,
      style: 'arrow',
    });
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0, 'Shen W dome should destroy incoming enemy projectile');

    // E shadow dash knockup
    dummy.x = state.player.x + 28;
    tryCastAllyChampionSkill(state, 'E');
    assert.ok(state.player.dashingTimer > 0);
    updateAllyChampionCombat(state, 1 / 60);
    assert.ok(dummy.airborneTimer > 0);

    // R shield + AoE
    state.yone.shield = 0;
    tryCastAllyChampionSkill(state, 'R');
    assert.ok(state.yone.shield >= Math.round(state.player.maxHp * 0.32));
  });
});

test('Irelia kit: E marks target, Q resets CD on marked enemy and heals, R fires 5 piercing marking blades', () => {
  withDevEngine((_engine, state) => {
    state.enemies = [];
    selectDevUnit(state, 'irelia');
    const dummy = state.enemies[0];
    assert.equal(dummy.isDummy, true);
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    tryCastAllyChampionSkill(state, 'E');
    assert.ok(dummy.markedByETimer > 0, 'Irelia E should mark enemy');
    assert.ok(dummy.suspendedTimer > 0, 'Irelia E should suspend enemy');

    state.player.hp = Math.floor(state.player.maxHp * 0.6);
    const hpBeforeQ = state.player.hp;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.player.cdQ, 0, 'Irelia Q should reset CD when hitting marked target');
    assert.ok(state.player.hp > hpBeforeQ, 'Irelia Q should heal on hit');

    // R fires 5 piercing blades that mark enemies
    state.projectiles = [];
    dummy.markedByETimer = 0;
    dummy.x = state.player.x + 120;
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.projectiles.length, 5);
    assert.ok(state.projectiles.every((p: any) => p.piercing && p.markOnHit));
    for (let i = 0; i < 20; i++) updateProjectiles(state, 1 / 60);
    assert.ok(dummy.markedByETimer > 0, 'Irelia R blades should mark enemy on hit');
  });
});

test('Karma exposes all 6 transparent spritesheets with valid non-empty crop frames', async () => {
  const { KARMA_FRAMES, KARMA_SHEETS, getKarmaFrameIndex, getKarmaJumpProgressFromVy } = await import('../src/game/systems/ioniaAlliesRenderer');
  const expectedCounts = { idle: 6, move: 6, jump: 6, attack: 6, skill: 6, hit: 6 } as const;
  assert.equal(KARMA_SHEETS.idle.src, '/assets/aistudio/karma_idle_spritesheet_transparent_00ab8da4.png');
  assert.equal(KARMA_SHEETS.attack.src, '/assets/aistudio/karma_attack_spritesheet_transparent_4bb017da.png');
  assert.equal(KARMA_SHEETS.skill.src, '/assets/aistudio/karma_skill_spritesheet_transparent_5ab1dbeb.png');
  assert.equal(KARMA_SHEETS.hit.src, '/assets/aistudio/karma_hit_spritesheet_transparent_cabf2e9b.png');
  for (const kind of ['idle', 'move', 'jump', 'attack', 'skill', 'hit'] as const) {
    assert.ok(KARMA_SHEETS[kind].src.startsWith('/assets/aistudio/karma_'));
    const frames = KARMA_FRAMES[kind];
    assert.equal(frames.length, expectedCounts[kind], `expected ${expectedCounts[kind]} frames for karma ${kind}`);
    for (const f of frames) {
      assert.ok(f.sw > 180 && f.footY > 360 && f.anchorX > 60 && f.anchorX < f.sw);
    }
    assert.equal(getKarmaFrameIndex(kind, 0, 0), 0);
    assert.equal(getKarmaFrameIndex(kind, 0, 0.99), expectedCounts[kind] - 1);
    assert.ok(getKarmaFrameIndex(kind, 0.5) >= 0 && getKarmaFrameIndex(kind, 0.5) < expectedCounts[kind]);
  }
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(-500)), 1);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(0)), 2);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(240)), 3);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(500)), 4);
});

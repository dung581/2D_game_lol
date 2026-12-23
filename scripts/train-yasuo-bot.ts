// Run: node --import ./scripts/test-preload.mjs scripts/train-yasuo-bot.ts
// Real Dev update loop with scripted opponents using player-facing controls.
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { BASELINE_YASUO_BOT_POLICY, type YasuoBotPolicy } from '../src/game/championBot';
import type { GameEngineContext } from '../src/game/systems/context';
import { REGIONS } from '../src/game/worldData';

const noop = () => {};
Object.assign(globalThis, {
  window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop },
  Image: class {},
});
soundFX.setMuted(true);
const rand = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
export const cases = [
  { unit: 'karma', style: 'kite' }, { unit: 'yone', style: 'rush' },
  { unit: 'yasuo', style: 'mirror' }, { unit: 'irelia', style: 'rush' },
  { unit: 'karma', style: 'kiteWide' }, { unit: 'yone', style: 'bait' },
] as const;
type Scenario = typeof cases[number];
function duel(policy: Readonly<YasuoBotPolicy>, scenario: Scenario, seed: number) {
  const originalRandom = Math.random;
  const inputNoise = rand(seed * 997 + 41);
  Math.random = rand(seed);
  const engine = new YasuoGameEngine(
    { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as unknown as HTMLCanvasElement,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop },
  );
  const { state: ctx, update } = engine as unknown as { state: GameEngineContext; update(dt: number): void };
  const tap = (key: string) => { engine.setTouchKey(key, true); engine.setTouchKey(key, false); };
  try {
    engine.startDevMode();
    engine.selectDevUnit(scenario.unit);
    engine.selectDevUnit('yasuo_bot');
    ctx.dev.panelOpen = false;
    ctx.player.invulnTimer = 0;
    ctx.save.hpPotions = 2;
    const p = ctx.player, e = ctx.enemies[0];
    if (!e.bot || e.bot.champion !== 'yasuo') throw new Error('Expected one Yasuo bot');
    const bot = e.bot;
    bot.yasuoPolicy = policy;
    const side = seed % 2 ? 1 : -1;
    p.x = 950;
    e.x = p.x + side * (155 + 225 * inputNoise());
    p.facing = side; e.facing = side === 1 ? -1 : 1;
    let next = 0;
    const rangeJitter = inputNoise() * 30 - 15;
    const dt = 1 / 60;
    let closeFrames = 0;
    for (let t = 0; t < 42 && p.hp > 0 && e.hp > 0 && !e.dead; t += dt) {
      const dx = e.x + e.w / 2 - p.x - p.w / 2;
      const face = dx >= 0 ? 1 : -1, distance = Math.abs(dx);
      const aligned = Math.abs(p.y + p.h - e.y - e.h) < 65;
      if (distance < 140 && aligned) closeFrames++;
      const kite = scenario.unit === 'karma', bait = scenario.style === 'bait';
      const ideal = (kite ? scenario.style === 'kiteWide' ? 345 : 240 : bait ? 153 : 79) + rangeJitter;
      const onCooldown = p.cdQ > 0.14;
      let move = distance > ideal + 20 ? face : distance < ideal - 30 && (kite || bait && onCooldown) ? -face : 0;
      const map = REGIONS[ctx.save.currentRegion as keyof typeof REGIONS];
      if (p.x < 105 && move < 0 || p.x > map.width - 155 && move > 0) move = face;
      if (t >= next) {
        next = t + 0.12 + inputNoise() * 0.12;
        // Turning uses the same movement input as the game. Cast the next tick if not facing the bot.
        if (p.hp < p.maxHp * 0.76 && ctx.save.hpPotions > 0) tap('Digit1');
        if (p.facing !== face) {
          if (!kite || !onCooldown || distance > 260) move = face;
        } else if (aligned) {
          if (scenario.unit === 'yone' && p.cdR <= 0 && distance < 285 && (e.airborneTimer > 0 || !!bot.action)) { tap('KeyR'); move = 0; }
          else if (scenario.unit === 'yasuo' && p.cdR <= 0 && e.airborneTimer > 0 && distance < 350) { tap('KeyR'); move = 0; }
          else if (kite && p.cdE <= 0 && distance < 190) tap('KeyE');
          else if (kite && p.cdW <= 0 && distance < 185) { tap('KeyW'); move = 0; }
          else if (p.cdQ <= 0 && distance < (kite || p.qStacks >= 2 ? 375 : scenario.unit === 'irelia' ? 260 : 147)) { tap('KeyQ'); move = 0; }
          else if (scenario.unit === 'yone' && p.cdW <= 0 && distance < 150) { tap('KeyW'); move = 0; }
          else if (p.basicAttackCooldown <= 0 && distance < (kite ? 310 : 90)) { tap('KeyA'); move = 0; }
        }
        if ((bait || scenario.style === 'mirror') && p.onGround &&
            ctx.tornadoes.some((tor) => tor.owner && (p.x - tor.x) * tor.vx > 0 && Math.abs(p.x - tor.x) < 270)) {
          tap('Space');
        }
      }
      engine.setTouchKey('ArrowLeft', move < 0);
      engine.setTouchKey('ArrowRight', move > 0);
      update.call(engine, dt);
    }
    const win = p.hp <= 0 ? 1 : e.hp <= 0 ? -1 : 0;
    const margin = Math.max(0, e.hp) / e.maxHp - Math.max(0, p.hp) / p.maxHp;
    return { win, margin, score: win * 0.5 + margin, closeFrames };
  } finally {
    engine.destroy();
    Math.random = originalRandom;
  }
}
export function measure(policy: Readonly<YasuoBotPolicy>, scenarios: readonly Scenario[], seeds: readonly number[]) {
  return scenarios.map(scenario => {
    const results = seeds.map(seed => duel(policy, scenario, seed));
    const avg = (key: 'margin' | 'score' | 'closeFrames') => results.reduce((total, r) => total + r[key], 0) / results.length;
    return { case: scenario.unit + ':' + scenario.style, score: avg('score'), margin: avg('margin'),
      wins: results.filter(r => r.win === 1).length, losses: results.filter(r => r.win === -1).length,
      timeouts: results.filter(r => r.win === 0).length, nearSeconds: avg('closeFrames') / 60 };
  });
}
export const meanScore = (rows: ReturnType<typeof measure>) => rows.reduce((s, r) => s + r.score, 0) / rows.length;
if (/[\\/]train-yasuo-bot\.ts$/.test(process.argv[1] ?? '')) {
  const baseline = BASELINE_YASUO_BOT_POLICY;
  const train = cases.slice(0, 4), seeds = [913, 1470, 2421, 2584];
  if (process.argv.includes('--smoke')) {
    const result = measure(baseline, train, seeds.slice(0, 2));
    console.log(JSON.stringify(result, null, 2));
    if (JSON.stringify(result) !== JSON.stringify(measure(baseline, train, seeds.slice(0, 2)))) throw new Error('Replay is nondeterministic');
  } else {
    const candidates = [baseline];
    for (const pursuitSpacing of [66, 82, 96]) {
      for (const thinkPeriod of [0.10, 0.135, 0.17]) {
        for (const retreatBefore of [0, 55]) {
          for (const dashMax of [185, 225]) {
            candidates.push({ ...baseline, pursuitSpacing, thinkPeriod, retreatBefore, dashMax });
          }
        }
      }
    }
    const ranked = candidates.map(policy => ({ policy, train: meanScore(measure(policy, train, seeds)) })).sort((a, b) => b.train - a.train);
    console.log(JSON.stringify({ ranked }));
    const validationSeeds = [4801, 5012, 5203, 5420, 5525, 5722, 5911, 6024];
    const validated = ranked.slice(0, 6).map(row => ({
      ...row, validation: meanScore(measure(row.policy, train, validationSeeds)),
    })).sort((a, b) => b.validation - a.validation);
    console.log(JSON.stringify({ validated }));
    const chosen = validated[0].policy;
    const held = Array.from({length: 24}, (_, i) => 31042 + i * 11);
    console.log(JSON.stringify({ chosen, baseline: measure(baseline, cases, held), candidate: measure(chosen, cases, held) }));
  }
}

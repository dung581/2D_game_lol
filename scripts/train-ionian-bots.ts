// Run: node --import ./scripts/test-preload.mjs scripts/train-ionian-bots.ts
// Real Dev update loop with scripted opponents using player-facing controls.
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { BASE_IONIAN_BOT_POLICIES, type IonianBotPolicy } from '../src/game/champions/ionianBot';
import { createInitialAllyChampionState, type PlayableIonianAlly } from '../src/game/champions/ioniaAlliesCombat';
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
const cases = [
  { unit: 'karma', style: 'kite' }, { unit: 'yone', style: 'rush' },
  { unit: 'yasuo', style: 'mirror' }, { unit: 'irelia', style: 'rush' },
  { unit: 'karma', style: 'kiteWide' }, { unit: 'yone', style: 'bait' },
] as const;
type Scenario = typeof cases[number];
function duel(champion: PlayableIonianAlly, policy: Readonly<IonianBotPolicy>, scenario: Scenario, seed: number) {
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
    engine.selectDevUnit(`${champion}_bot`);
    ctx.dev.panelOpen = false;
    ctx.player.invulnTimer = 0;
    ctx.save.hpPotions = 2;
    const p = ctx.player, e = ctx.enemies[0];
    if (!e.bot || e.bot.champion !== champion) throw new Error('Expected an Ionian bot');
    const bot = e.bot;
    bot.ionian = { visual: createInitialAllyChampionState(), marked: 0, tether: 0, policy };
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
          if (scenario.unit === 'yone' && p.cdR <= 0 && distance < 285 && (e.airborneTimer > 0 || !!bot.ionian?.cast)) { tap('KeyR'); move = 0; }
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
function measure(champion: PlayableIonianAlly, policy: Readonly<IonianBotPolicy>, scenarios: readonly Scenario[], seeds: readonly number[]) {
  return scenarios.map(scenario => {
    const results = seeds.map(seed => duel(champion, policy, scenario, seed));
    const avg = (key: 'margin' | 'score' | 'closeFrames') => results.reduce((total, r) => total + r[key], 0) / results.length;
    return { case: scenario.unit + ':' + scenario.style, score: avg('score'), margin: avg('margin'),
      wins: results.filter(r => r.win === 1).length, losses: results.filter(r => r.win === -1).length,
      timeouts: results.filter(r => r.win === 0).length, nearSeconds: avg('closeFrames') / 60 };
  });
}
type Measurement = ReturnType<typeof measure>;
const meanScore = (rows: Measurement) => rows.reduce((s, r) => s + r.score, 0) / rows.length;
for (const champion of ['karma','shen','irelia'] as const) {
  if (process.argv[2] && process.argv[2] !== champion) continue;
  const baseline = BASE_IONIAN_BOT_POLICIES[champion];
  const secondRound = process.argv[3] === 'combo';
  const train = cases.slice(0, 4), seeds = secondRound ? [3072, 3201, 3348, 3519] : [913, 1470, 2421, 2584];
  const baselineSmoke = measure(champion, baseline, train, seeds.slice(0, 2));
  if (JSON.stringify(baselineSmoke) !== JSON.stringify(measure(champion, baseline, train, seeds.slice(0, 2)))) throw new Error('Replay is nondeterministic');
  const candidates = [baseline];
  for (const approach of champion === 'karma' ? [285, 345] : [48, baseline.approach]) {
    for (const retreat of champion === 'karma' ? [160, 235, 295] : [0]) {
      for (const think of [.065, .10, .14]) {
        for (const prioritizeGapClose of [false, true]) {
          const policy = { approach, retreat, think, prioritizeGapClose };
          if (JSON.stringify(policy) !== JSON.stringify(baseline)) candidates.push(policy);
        }
      }
    }
  }
  if (secondRound) {
    candidates.length = 1;
    for (const approach of [48, baseline.approach]) {
      for (const think of [.065, .10, .14]) {
        for (const [ireliaCombo, holdWForThreat] of [[true, false], [false, true], [true, true]]) {
          candidates.push({ ...baseline, approach, think, ireliaCombo, holdWForThreat });
        }
      }
    }
  }
  const ranked = candidates.map(policy => ({ policy, train: meanScore(measure(champion, policy, train, seeds)) })).sort((a, b) => b.train - a.train);
  const validationSeeds = secondRound ? [19084,19205,19414,19611,19826,20051,20194,20343] : [4801, 5012, 5203, 5420, 5525, 5722, 5911, 6024];
  const validated = [ ...ranked.slice(0, 6).filter(r => r.policy !== baseline), { policy: baseline, train: ranked.find(r => r.policy === baseline)!.train } ].map(row => ({
    ...row, validation: meanScore(measure(champion, row.policy, train, validationSeeds)),
  })).sort((a,b) => b.validation - a.validation);
  const chosen = validated[0].policy;
  const held = Array.from({length: 24}, (_, i) => (secondRound ? 48332 : 34842) + i * 11);
  console.log(JSON.stringify({ champion, candidates: candidates.length, validated, chosen, baseline: measure(champion, baseline, cases, held), candidate: measure(champion, chosen, cases, held) }));
}

// Run: node --import ./scripts/test-preload.mjs scripts/train-yone-challenge.ts
// Real Dev update loop with scripted opponents using player-facing controls.
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { HARD_DEV_YONE_BOT_POLICY, TRAINED_YONE_BOT_POLICY, type YoneBotPolicy } from '../src/game/championBot';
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
  { unit: 'karma', style: 'kiteWide' }, { unit: 'shen', style: 'bait' },
  { unit: 'irelia', style: 'combo' },
] as const;
type Scenario = typeof cases[number];
function duel(policy: Readonly<YoneBotPolicy>, scenario: Scenario, seed: number) {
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
    engine.selectDevUnit('yone_bot');
    ctx.dev.panelOpen = false;
    ctx.player.invulnTimer = 0;
    ctx.save.hpPotions = 2;
    const p = ctx.player, e = ctx.enemies[0];
    if (!e.bot || e.bot.champion !== 'yone') throw new Error('Expected one Yone bot');
    const bot = e.bot;
    bot.yonePolicy = policy;
    const side = seed % 2 ? 1 : -1;
    p.x = 950;
    e.x = p.x + side * (155 + 225 * inputNoise());
    p.facing = side; e.facing = side === 1 ? -1 : 1;
    let next = 0;
    const rangeJitter = inputNoise() * 30 - 15;
    const dt = 1 / 60;
    let closeFrames = 0, holdUntil = 0, guarded = 0, markedBefore = false, comboHits = 0;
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
      if (scenario.style === 'combo') {
        const ally = ctx.allyChampion;
        if (ally.ireliaWHold !== undefined || t < holdUntil) {
          engine.setTouchKey('KeyW', t < holdUntil);
          move = 0;
        } else if ((e.ireliaMarkTimer ?? 0) > 0 && p.cdQ <= 0 && distance < 300 && aligned) {
          tap('KeyQ'); move = 0;
        } else if (ally.ireliaEPlacement && aligned && distance < 185) {
          // Face the opposite direction so the second blade cuts through the target.
          if (p.facing === face) move = -face;
          else { tap('KeyE'); move = 0; }
        } else if (p.cdW <= 0 && p.facing === face && aligned && distance < 160 && bot.action && bot.action.elapsed < .21) {
          engine.setTouchKey('KeyW', true); holdUntil = t + .29; guarded++; move = 0;
        } else if (!ally.ireliaEPlacement && p.cdE <= 0 && p.facing === face && aligned && distance < 168) {
          tap('KeyE'); move = 0;
        } else if (t >= next) {
          next = t + .15 + inputNoise() * .12;
          if (p.hp < p.maxHp * 0.76 && ctx.save.hpPotions > 0) tap('Digit1');
          if (p.facing !== face) move = face;
          else if (aligned && p.cdQ <= 0 && distance < 235) { tap('KeyQ'); move = 0; }
          else if (aligned && p.basicAttackCooldown <= 0 && distance < 90) { tap('KeyA'); move = 0; }
        }
      } else if (t >= next) {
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
      const marked = (e.ireliaMarkTimer ?? 0) > 0, oldHp = e.hp;
      update.call(engine, dt);
      if (scenario.style === 'combo' && marked && !(e.ireliaMarkTimer ?? 0) && e.hp < oldHp) comboHits++;
      if ((e.ireliaMarkTimer ?? 0) > 0) markedBefore = true;
    }
    const win = p.hp <= 0 ? 1 : e.hp <= 0 ? -1 : 0;
    const margin = Math.max(0, e.hp) / e.maxHp - Math.max(0, p.hp) / p.maxHp;
    return { win, margin, score: win * 0.5 + margin, closeFrames, guarded, markedBefore, comboHits };
  } finally {
    engine.destroy();
    Math.random = originalRandom;
  }
}
function measure(policy: Readonly<YoneBotPolicy>, scenarios: readonly Scenario[], seeds: readonly number[]) {
  return scenarios.map(scenario => {
    const results = seeds.map(seed => duel(policy, scenario, seed));
    const avg = (key: 'margin' | 'score' | 'closeFrames') => results.reduce((total, r) => total + r[key], 0) / results.length;
    return { case: scenario.unit + ':' + scenario.style, score: avg('score'), margin: avg('margin'),
      wins: results.filter(r => r.win === 1).length, losses: results.filter(r => r.win === -1).length,
      timeouts: results.filter(r => r.win === 0).length, nearSeconds: avg('closeFrames') / 60,
      wGuards: results.reduce((s,r)=>s+r.guarded,0), markedDuels: results.filter(r=>r.markedBefore).length,
      eIntoQ: results.reduce((s,r)=>s+r.comboHits,0) };
  });
}
const meanScore = (rows: ReturnType<typeof measure>) => rows.reduce((s, r) => s + r.score, 0) / rows.length;
{
  const baseline = TRAINED_YONE_BOT_POLICY;
  const train = [cases[0], cases[1], cases[2], cases[6]], seeds = [330041, 661023, 901543, 170321, 631904, 52765];
  if (!process.argv.includes('--search')) {
    const chosen = HARD_DEV_YONE_BOT_POLICY;
    for (const offset of [3031411,3361701]) {
      const held = Array.from({length:24},(_,i)=>offset+i*103);
      console.log(JSON.stringify({ chosen, baseline:measure(baseline,cases,held), candidate:measure(chosen,cases,held) }));
    }
  } else {
    const candidates = [baseline];
    for (const thinkPeriod of [.04,.07,.10]) {
      for (const pursuitSpacing of [50,72]) {
        for (const eMin of [106,145]) {
          for (const prioritizeW of [false,true]) {
            candidates.push({ ...baseline, thinkPeriod, pursuitSpacing, eMin, prioritizeW });
          }
        }
      }
    }
    const ranked = candidates.map(policy => ({ policy, score: meanScore(measure(policy, train, seeds)) })).sort((a,b) => b.score-a.score);
    console.log(JSON.stringify({ ranked:ranked.slice(0,8) }));
    const validationSeeds = Array.from({length: 9}, (_,i)=>530051+i*73);
    const validated = [...ranked.slice(0,7), {policy:baseline, score:ranked.find(r=>r.policy===baseline)!.score}]
      .map(row=>({...row,validation:meanScore(measure(row.policy,cases,validationSeeds))}))
      .sort((a,b)=>b.validation-a.validation);
    console.log(JSON.stringify({ validated }));
    const chosen = validated[0].policy;
    for (const offset of [3031411,3361701]) {
      const held = Array.from({length:24},(_,i)=>offset+i*103);
      console.log(JSON.stringify({ chosen, baseline:measure(baseline,cases,held), candidate:measure(chosen,cases,held) }));
    }
  }
}

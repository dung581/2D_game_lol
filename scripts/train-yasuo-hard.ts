import { HARD_DEV_YASUO_BOT_POLICY, TRAINED_DEV_YASUO_BOT_POLICY as baseline, type YasuoBotPolicy } from '../src/game/championBot';
import { EXPERIMENTAL_YASUO_NEURAL_WEIGHTS } from '../src/game/champions/yasuoNeuralSpacing';
import { cases, meanScore, measure } from './train-yasuo-bot';

const train = cases.slice(0, 4);
const trainSeeds = [73105, 73216, 73329, 73410, 73523];
const validSeeds = Array.from({length: 10}, (_, i) => 82051 + 61 * i);
const holdout = Array.from({length: 24}, (_, i) => 633707 + 109 * i);
if (process.argv.includes('--confirm')) {
  const seeds = Array.from({length: 24}, (_, i) => 821003 + 103 * i);
  const old = measure(baseline, cases, seeds), candidate = measure(HARD_DEV_YASUO_BOT_POLICY, cases, seeds);
  console.log(JSON.stringify({ baseline: old, candidate, baselineScore: meanScore(old), candidateScore: meanScore(candidate) }));
} else {
const candidates: Readonly<YasuoBotPolicy>[] = [baseline];
for (const thinkPeriod of [0.06, 0.09, 0.115]) {
  for (const closeGap of [0, 245, 280]) {
    for (const readMotion of [false, true]) {
      for (const punishOpening of [false, true]) candidates.push({ ...baseline, thinkPeriod, closeGap, readMotion, punishOpening });
    }
  }
}
const ranked = candidates.map(policy => ({policy, trainScore: meanScore(measure(policy, train, trainSeeds))}))
  .sort((a, b) => b.trainScore - a.trainScore);
console.log(JSON.stringify({ranked}));
const finalists = ranked.slice(0, 5);
for (const {policy,trainScore} of finalists.slice(0, 3)) {
  finalists.push({policy: {...policy, neuralSpacing: EXPERIMENTAL_YASUO_NEURAL_WEIGHTS}, trainScore});
}
const validation = finalists.map(r => ({ ...r, validationScore: meanScore(measure(r.policy, train, validSeeds)) }))
  .sort((a,b)=>b.validationScore-a.validationScore);
console.log(JSON.stringify({validation}));
const winner = validation[0].policy;
const old = measure(baseline, cases, holdout), candidate = measure(winner, cases, holdout);
console.log(JSON.stringify({ winner, baseline: old, candidate, baselineScore: meanScore(old), candidateScore: meanScore(candidate) }));
}

// Episode-level neuroevolution. Train/validation/test seeds are disjoint.
import { readFileSync } from 'node:fs';
import { TRAINED_DEV_YASUO_BOT_POLICY as baseline } from '../src/game/championBot';
import { NEURAL_SPACING_WEIGHT_COUNT } from '../src/game/champions/yasuoNeuralSpacing';
import { cases, measure, meanScore } from './train-yasuo-bot';

const seedSalt = Number(process.env.BOT_SEED_SALT ?? 20261221);
if (!Number.isSafeInteger(seedSalt)) throw new Error('BOT_SEED_SALT must be an integer');
let seed = seedSalt;
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const zero = Array.from({ length: NEURAL_SPACING_WEIGHT_COUNT }, () => 0);
const parentPath = process.env.YASUO_NEURAL_PARENT;
const priorWeights = parentPath ? JSON.parse(readFileSync(parentPath, 'utf8')).weights : zero;
if (!Array.isArray(priorWeights) || priorWeights.length !== zero.length || !priorWeights.every(Number.isFinite)) {
  throw new Error('Invalid parent weights');
}
const freshSeeds = (group: number, count: number, step: number) =>
  Array.from({length: count}, (_, i) => seedSalt * 97 + group * 29_873 + step * i);
const trainSeeds = freshSeeds(1, 5, 13);
const validationSeeds = freshSeeds(2, 11, 19);
const heldSeeds = freshSeeds(3, 24, 23);
const trainCases = cases.slice(0, 4);
const mutate = (weights: readonly number[], radius: number) => weights.map(x =>
  Math.round(1000 * Math.min(2, Math.max(-2, x + radius * (rand() + rand() - 1)))) / 1000);
const score = (weights: readonly number[], seeds: readonly number[]) =>
  meanScore(measure({ ...baseline, neuralSpacing: weights }, trainCases, seeds));
const generationWinners = [{ weights: priorWeights, fitness: score(priorWeights, trainSeeds) }];
let parents = generationWinners.slice();
for (let gen = 0; gen < 6; ++gen) {
  const next = Array.from({length: 12}, (_, i) => {
    const weights = mutate(parents[i % parents.length].weights, 0.95 - gen * 0.09);
    return { weights, fitness: score(weights, trainSeeds) };
  });
  parents = [...parents, ...next].sort((a, b) => b.fitness - a.fitness).slice(0, 3);
  generationWinners.push(...parents);
  console.log(JSON.stringify({ generation: gen + 1, fitness: parents[0].fitness }));
}
// Select on validation only, and report the no-network comparison separately.
const unique = [...new Map(generationWinners.map(x => [JSON.stringify(x.weights), x])).values()];
const ranked = unique.filter(x => x.weights.some((n: number) => n !== 0))
  .map(x => ({ ...x, validation: score(x.weights, validationSeeds) }))
  .sort((a, b) => b.validation - a.validation);
const chosen = ranked[0];
if (!chosen) throw new Error('No neural candidate was produced');
const old = measure(baseline, cases, heldSeeds);
const candidate = measure({ ...baseline, neuralSpacing: chosen.weights }, cases, heldSeeds);
const incumbent = parentPath ? measure({ ...baseline, neuralSpacing: priorWeights }, cases, heldSeeds) : old;
console.log(JSON.stringify({
  seedSalt, trainSeeds, validationSeeds, heldSeeds, weights: chosen.weights,
  trainFitness: chosen.fitness, validationFitness: chosen.validation,
  baselineValidation: meanScore(measure(baseline, trainCases, validationSeeds)),
  baseline: old, incumbent, candidate, meanScoreDelta: meanScore(candidate) - meanScore(incumbent),
}));

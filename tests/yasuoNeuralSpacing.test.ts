import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inferYasuoNeuralSpacing, EXPERIMENTAL_YASUO_NEURAL_WEIGHTS, NEURAL_SPACING_WEIGHT_COUNT } from '../src/game/champions/yasuoNeuralSpacing';

const state = { distance: 180, height: 0, closingSpeed: 0, opponentAttacking: false, qAvailable: true, healthAdvantage: 0.2 };
test('Yasuo spacing network is bounded and uses observable state', () => {
  const weights = EXPERIMENTAL_YASUO_NEURAL_WEIGHTS;
  assert.equal(weights.length, NEURAL_SPACING_WEIGHT_COUNT);
  const a = inferYasuoNeuralSpacing(weights, state, 66);
  const b = inferYasuoNeuralSpacing(weights, { ...state, closingSpeed: -295, opponentAttacking: true }, 66);
  assert.ok(a >= 40 && a <= 135);
  assert.ok(b >= 40 && b <= 135);
  assert.notEqual(a, b);
  assert.equal(inferYasuoNeuralSpacing(new Array(49).fill(0), state, 66), 66);
  assert.equal(inferYasuoNeuralSpacing([1], state, 66), 66);
});

test('invalid neural output falls back to the trained non-neural spacing', () => {
  assert.equal(inferYasuoNeuralSpacing(new Array(49).fill(NaN), state, 66), 66);
});

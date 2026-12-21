// 6 inputs -> 6 tanh hidden units -> 1 tanh output. Learned offline on Dev duels.
export const NEURAL_SPACING_WEIGHT_COUNT = 49;
export interface SpacingState {
  distance: number;
  height: number;
  closingSpeed: number;
  opponentAttacking: boolean;
  qAvailable: boolean;
  healthAdvantage: number;
}

export function inferYasuoNeuralSpacing(weights: readonly number[], state: SpacingState, base: number): number {
  if (weights.length !== NEURAL_SPACING_WEIGHT_COUNT) return base;
  const inputs = [
    Math.min(1, state.distance / 360),
    Math.min(1, state.height / 120),
    Math.max(-1, Math.min(1, state.closingSpeed / 340)),
    Number(state.opponentAttacking),
    Number(state.qAvailable),
    Math.max(-1, Math.min(1, state.healthAdvantage)),
  ];
  let out = weights[48];
  for (let h = 0; h < 6; ++h) {
    let a = weights[h * 7 + 6];
    for (let i = 0; i < 6; ++i) a += inputs[i] * weights[h * 7 + i];
    out += Math.tanh(a) * weights[42 + h];
  }
  return Number.isFinite(out) ? Math.max(40, Math.min(135, base + 45 * Math.tanh(out))) : base;
}

// First Dev experiment, deliberately opt-in: not better on held-out fights.
export const EXPERIMENTAL_YASUO_NEURAL_WEIGHTS = [
  0.035, -0.082, -0.261, -0.138, -0.243, -0.311, -0.312,
  -0.117, 0.026, -0.172, -0.196, -0.156, -0.59, -0.31,
  0.09, 0.041, -0.24, 0.619, 0.426, -0.429, 0.199,
  0.135, -0.518, -0.274, 0.009, -0.214, 0.639, 0.143,
  -0.02, 0.051, 0.207, 0.068, -0.636, 0.352, -0.235,
  -0.036, 0.784, 0.37, -0.156, 0.633, -0.651, 0.772,
  -0.328, 0.797, -0.322, 0.487, 0.122, -0.227, 0.024,
] as const;

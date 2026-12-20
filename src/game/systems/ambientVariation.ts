export interface AmbientBurstOptions {
  slotSeconds: number;
  minStart: number;
  maxStart: number;
  minDuration: number;
  maxDuration: number;
  skipChance?: number;
  seed: number;
}

export function ambientNoise(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 0x100000000;
}

export function ambientEnvelope(t: number): number {
  return Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, t))), 1.4);
}

/**
 * Pure weather timing: one optional burst per slot, with jittered start, duration and strength.
 * Uses only the caller's time and seed. Never consumes combat RNG, writes save data, or schedules timers.
 */
export function sampleAmbientBurst(time: number, options: AmbientBurstOptions) {
  if (!Number.isFinite(time) || time < 0 || !Number.isFinite(options.slotSeconds) || options.slotSeconds <= 0) return null;
  const slot = Math.floor(time / options.slotSeconds);
  const seed = (slot * 1103 + options.seed) | 0;
  const start = Math.max(0, options.minStart + (options.maxStart - options.minStart) * ambientNoise(seed + 1));
  const duration = Math.min(options.slotSeconds - start,
    options.minDuration + (options.maxDuration - options.minDuration) * ambientNoise(seed + 2));
  const elapsed = time - slot * options.slotSeconds - start;
  if (ambientNoise(seed + 4) < (options.skipChance ?? 0) || elapsed <= 0 || elapsed >= duration) return null;
  return {
    elapsed, duration, seed, strength: ambientNoise(seed + 3),
    envelope: ambientEnvelope(elapsed / duration),
  };
}

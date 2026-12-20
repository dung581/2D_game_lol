import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleAmbientBurst } from '../src/game/systems/ambientVariation';
import { sampleShurimaGust } from '../src/game/systems/regionAirEffects';

test('Shurima sand drifts have quiet gaps and varied starts, speeds and particle density', () => {
  const starts = new Set<number>(), counts = new Set<number>(), speeds = new Set<number>();
  let quiet = 0, visible = 0;
  for (let step = 0; step < 3600; step++) {
    const time = step / 20;
    const gust = sampleShurimaGust(time);
    if (!gust) { quiet++; continue; }
    visible++;
    starts.add(Math.round((time % 9 - gust.elapsed) * 100));
    counts.add(gust.count);
    speeds.add(gust.speed);
    assert.ok(gust.opacity >= 0 && gust.opacity <= 1);
    assert.ok(gust.count >= 6 && gust.count <= 33);
    assert.ok(gust.speed >= 125 && gust.speed <= 340);
  }
  assert.ok(quiet > visible * 2);
  assert.ok(starts.size >= 5 && counts.size >= 5 && speeds.size >= 5);
});

test('reusable ambient sampler is deterministic, supports alternate effect seeds and does not overlap slots', () => {
  const options = { seed: 25, slotSeconds: 7, minStart: 1, maxStart: 2.5, minDuration: 1, maxDuration: 6 };
  let distinct = false;
  for (let i = 0; i < 400; i++) {
    const time = i / 10;
    const burst = sampleAmbientBurst(time, options);
    assert.deepEqual(burst, sampleAmbientBurst(time, options));
    const other = sampleAmbientBurst(time, { ...options, seed: 90 });
    if (burst?.seed !== other?.seed) distinct = true;
    if (burst) assert.ok(time % options.slotSeconds + burst.duration - burst.elapsed <= options.slotSeconds + 1e-6);
  }
  assert.ok(distinct);
  assert.equal(sampleAmbientBurst(-1, options), null);
});

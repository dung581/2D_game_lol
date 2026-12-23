import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { spriteImageHeader } from './helpers/spriteImageHeader';

// Every sprite changed from PNG to exact-RGBA WebP. Keep dimensions and alpha stable;
// prevent a future change accidentally serving a lossy sprite or retaining obsolete duplicates.
const optimized = [
  ['public/assets/aistudio/karma_attack_spritesheet_transparent_4bb017da.webp', 2048, 430],
  ['public/assets/aistudio/karma_hit_spritesheet_transparent_cabf2e9b.webp', 2048, 430],
  ['public/assets/aistudio/karma_idle_spritesheet_transparent_00ab8da4.webp', 2048, 439],
  ['public/assets/aistudio/karma_jump_spritesheet_transparent_0403ac9b.webp', 2520, 522],
  ['public/assets/aistudio/karma_run_spritesheet_transparent_1746f35f.webp', 2520, 407],
  ['public/assets/aistudio/karma_skill_spritesheet_transparent_5ab1dbeb.webp', 2048, 430],
  ['public/assets/ionia-allies/shen/hit.webp', 2048, 313],
  ['public/assets/ionia-allies/shen/idle.webp', 2048, 310],
  ['public/assets/ionia-allies/shen/jump.webp', 2048, 438],
  ['public/assets/ionia-allies/shen/run.webp', 2048, 535],
  ['public/assets/irelia/model/irelia-aa-diagonal.webp', 1774, 887],
  ['public/assets/irelia/model/irelia-aa-whirl.webp', 1774, 887],
  ['public/assets/irelia/model/irelia-blades.webp', 1824, 1376],
  ['public/assets/irelia/model/irelia-die.webp', 2172, 724],
  ['public/assets/irelia/model/irelia-idle.webp', 2172, 724],
  ['public/assets/irelia/model/irelia-jump.webp', 2172, 724],
  ['public/assets/irelia/model/irelia-model.webp', 1199, 1312],
  ['public/assets/irelia/model/irelia-run.webp', 2172, 724],
  ['public/assets/karma/effects/mantra-ground.webp', 1536, 576],
  ['public/assets/yone/q3-forward-wind.webp', 1774, 887],
] as const;

test('all 20 optimized large sprite assets are transparent lossless WebP with unchanged geometry', () => {
  for (const [path, width, height] of optimized) {
    assert.deepEqual(spriteImageHeader(readFileSync(path)), { width, height, alpha: true, lossless: true, format: 'webp' }, path);
    assert.equal(existsSync(path.replace(/\.webp$/, '.png')), false, path);
  }
});

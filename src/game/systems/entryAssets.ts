import type { RegionId } from '../types';
import { yasuoSprites } from '../sprites';
import { CHAMPION_PORTRAITS, REGIONS } from '../worldData';
import { prepareImage } from './imageCache';
import type { EntryAsset } from './entryPreparation';

export function getEntryVisuals(region: RegionId, dev: boolean): EntryAsset[] {
  const images = new Set([
    REGIONS[region].bgImage,
    CHAMPION_PORTRAITS.yasuo,
    CHAMPION_PORTRAITS.zed,
    '/assets/zed-body.png',
    '/assets/zed-animation/movement-sheet.png',
    '/assets/zed-animation/attack-sheet.png',
    '/assets/zed-animation/zed-sprite-sheet.png',
    '/assets/zed-animation/zed-sprite-sheet-packed.png',
  ]);
  if (region === 'wasteland_prologue' || region === 'ionia_bridge') {
    images.add('/assets/terrain/ionia-ravine/rock-face.svg');
    images.add('/assets/terrain/ionia-ravine/moss-cap.svg');
  }
  if (dev || region === 'ionia_village') images.add('/assets/dummy/dummy_chibi_transparent.webp');
  return [
    ...[...images].map((src): EntryAsset => signal => prepareImage(src, signal)),
    ...(['idle', 'run', 'basic_attack_1', 'q_skill'] as const)
      .map((anim): EntryAsset => () => yasuoSprites.waitFor(anim)),
  ];
}

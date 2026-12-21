import { REFERENCE_RAVINE_ASSETS } from './referenceRavine';
import type { RegionId } from '../types';
import { yasuoSprites } from '../sprites';
import { CHAMPION_PORTRAITS, REGIONS } from '../worldData';
import { prepareImage } from './imageCache';
import { REFERENCE_BRIDGE_ASSETS } from './referenceBridge';
import type { EntryAsset } from './entryPreparation';

export function getEntryVisuals(region: RegionId, dev: boolean): EntryAsset[] {
  const images = new Set([REGIONS[region].bgImage, CHAMPION_PORTRAITS.yasuo]);
  if (region === 'wasteland_prologue' || region === 'ionia_bridge') {
    images.add('/assets/terrain/ionia-ravine/rock-face.svg');
    images.add('/assets/terrain/ionia-ravine/moss-cap.svg');
  }
  if (region === 'wasteland_prologue') {
    for (const asset of REFERENCE_RAVINE_ASSETS) images.add(asset);
  }
  if (region === 'ionia_bridge') {
    for (const asset of REFERENCE_BRIDGE_ASSETS) images.add(asset);
  }
  if (dev || region === 'ionia_village') images.add('/assets/dummy/dummy_chibi_transparent.webp');
  return [
    ...[...images].map((src): EntryAsset => signal => prepareImage(src, signal)),
    ...(['idle', 'run', 'basic_attack_1', 'q_skill'] as const)
      .map((anim): EntryAsset => () => yasuoSprites.waitFor(anim)),
  ];
}

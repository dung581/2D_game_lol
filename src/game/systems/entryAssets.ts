import {monsterAnimationSrc} from './monsterAnimation';
import {monsterModelSrc} from './monsterModels';
import { YASUO_E_MARK_ICON } from './yasuoEMarkVisual';
import { TAUNT_ICON } from './shenTauntVisual';
import { IRELIA_MARK_ICON } from './ireliaMarkVisual';
import { CHANNELING_ICON } from './skillChannel';
import { getCampaignTerrainMaterial } from './campaignTerrainDepth';
import { REFERENCE_RAVINE_ASSETS } from './referenceRavine';
import type { RegionId } from '../types';
import { yasuoSprites } from '../sprites';
import { CHAMPION_PORTRAITS, HAYUN_NPC_SRC, REGIONS } from '../worldData';
import { prepareImage } from './imageCache';
import { REFERENCE_BRIDGE_ASSETS } from './referenceBridge';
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
  images.add(CHANNELING_ICON);
  images.add(IRELIA_MARK_ICON);
  images.add(YASUO_E_MARK_ICON);
  images.add(TAUNT_ICON);
  for (const spawn of REGIONS[region].spawns) { const src=monsterAnimationSrc(spawn.kind)??monsterModelSrc(spawn.kind); if(src) images.add(src); }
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
  const material = getCampaignTerrainMaterial(region);
  if (material) images.add(material);
  if (dev || region === 'ionia_village') {
    images.add('/assets/dummy/dummy_chibi_transparent.webp');
    images.add(HAYUN_NPC_SRC);
  }
  return [
    ...[...images].map((src): EntryAsset => signal => prepareImage(src, signal)),
    ...(['idle', 'run', 'basic_attack_1', 'q_skill'] as const)
      .map((anim): EntryAsset => () => yasuoSprites.waitFor(anim)),
  ];
}

import { HAYUN_NPC_SRC } from '../worldData';
import { drawHayunIdle } from './hayunIdle';
import { ATAKHAN_PHASE_LINES, BRIDGE_PHASE_SCENE_SECONDS } from './bridgeBossPhases';
import { drawShenHeldEcho, drawShenScabbard, shenWeaponFrame, shenWeaponPose, type ShenWeaponPose } from './shenWeaponPose';
import { SHEN_W_RADIUS, type ShenBlade } from '../champions/shenKit';
import { drawShenSpiritBlade, sampleShenSpiritBlade } from './shenSpiritBlade';
import { prewarmKarmaQFireballs } from './karmaQVisual';
import { KARMA_MANTRA_HOLD_SECONDS } from '../champions/karmaPassive';
import { drawKarmaRGroundEffect, prewarmKarmaRGroundEffect } from './karmaRGroundVisual';
import { drawKarmaEShield, prewarmKarmaEShield } from './karmaEShieldVisual';
import type { KarmaEShieldVisual } from '../champions/karmaShield';
import { drawIreliaRBody, ireliaRBodyPose } from './ireliaRBody';
import { drawIreliaE, type IreliaECut, type IreliaEPlacement } from './ireliaE';
import { drawIreliaWFinish, ireliaWFinishBodyIndex, sampleIreliaWFinish, type IreliaWFinish } from './ireliaWFinish';
import { drawIreliaBasicArc, ireliaBasicBladeFormation, sampleIreliaBasicVisual, type IreliaBasicPose, type IreliaBasicVisual } from './ireliaBasicVisual';
import { drawIreliaBasicBody, drawIreliaBodyFrame, prewarmIreliaBasicBody, type IreliaBodyFrameIndex } from './ireliaBasicSheets';
import { drawIreliaQPetals, drawIreliaQVisual, ireliaQBladeFormation, sampleIreliaQVisual, type IreliaQVisual } from './ireliaQVisual';
import { KARMA_TARGET_RANGE } from './rangedBasicTarget';
import { drawShenRunFabric } from './shenRunFabric';
import { KARMA_MANTRA_W_RADIUS } from '../champions/ioniaAlliesCombat';
import { KARMA_W_LINK_SECONDS } from '../champions/karmaPassive';
import { getShenAirborneAnchor, getShenFrame, getShenRunLayers, selectShenPose, SHEN_SHEETS, SHEN_RUN_LEGS_SRC, type ShenPose } from './shenSprites';
import type { EnemyEntity, NpcDef } from '../types';
import {
  BRIDGE_LINES,
  BRIDGE_LINE_SEC,
  BRIDGE_RUN_IN_SEC,
  BRIDGE_WINDUP_AT,
  BRIDGE_BLAST_AT,
  BRIDGE_BOSS_LIFT_AT,
  BRIDGE_BOSS_LAND_AT,
  getBridgeIntroCenter,
  getBridgeAllyX,
  type BridgeAllyId,
  type BridgeAllyState,
  type BridgeAssist,
} from './bridgeEncounter';
import { getCachedImage } from './imageCache';
import { IRELIA_W_AFTERIMAGE_ALPHA, IRELIA_W_BLADE_LENGTH, IRELIA_W_HELD_ORBIT_SCALE, drawIreliaWShadow, ireliaWShadowSegments, ireliaWBladeAfterimage, ireliaWBladeOrbit, ireliaWOrbitProgress } from './ireliaWOrbit';
import { drawIreliaBlades, ireliaBladeAge, ireliaBladePoses } from './ireliaBlades';
import { drawIreliaSprite, ireliaDefeatAge, selectIreliaPose } from './ireliaSprites';

export type IonianAlly = 'irelia' | 'shen' | 'karma';
export type KarmaAnimKind = 'idle' | 'move' | 'jump' | 'attack' | 'skill' | 'hit';
const ROOT = '/assets/ionia-allies';
const IRELIA_BODY_SIZE = 88;
let shenSheetsPreloaded = false;

export const KARMA_SHEETS: Record<KarmaAnimKind, { src: string; bodyHeight: number; fps: number }> = {
  idle: { src: '/assets/aistudio/karma_idle_spritesheet_transparent_00ab8da4.webp', bodyHeight: 395, fps: 6.5 },
  move: { src: '/assets/aistudio/karma_run_spritesheet_transparent_1746f35f.webp', bodyHeight: 363, fps: 10 },
  jump: { src: '/assets/aistudio/karma_jump_spritesheet_transparent_0403ac9b.webp', bodyHeight: 405, fps: 10 },
  attack: { src: '/assets/aistudio/karma_attack_spritesheet_transparent_4bb017da.webp', bodyHeight: 388, fps: 12 },
  skill: { src: '/assets/aistudio/karma_skill_spritesheet_transparent_5ab1dbeb.webp', bodyHeight: 393, fps: 11 },
  hit: { src: '/assets/aistudio/karma_hit_spritesheet_transparent_cabf2e9b.webp', bodyHeight: 383, fps: 12 },
};

export interface KarmaFrame {
  readonly sx: number;
  readonly sw: number;
  readonly anchorX: number;
  readonly footY: number;
}

// Cropped from transparent sheet columns to align planted feet and avoid neighboring frame bleed.
export const KARMA_IDLE_FRAMES: readonly KarmaFrame[] = [
  { sx: 42, sw: 245, anchorX: 130, footY: 416 },
  { sx: 375, sw: 247, anchorX: 131, footY: 413 },
  { sx: 704, sw: 247, anchorX: 131, footY: 418 },
  { sx: 1051, sw: 245, anchorX: 130, footY: 418 },
  { sx: 1377, sw: 243, anchorX: 131, footY: 421 },
  { sx: 1707, sw: 245, anchorX: 131, footY: 416 },
];

export const KARMA_MOVE_FRAMES: readonly KarmaFrame[] = [
  { sx: 43, sw: 334, anchorX: 189, footY: 385 },
  { sx: 465, sw: 330, anchorX: 188, footY: 385 },
  { sx: 884, sw: 332, anchorX: 191, footY: 385 },
  { sx: 1302, sw: 328, anchorX: 188, footY: 385 },
  { sx: 1719, sw: 328, anchorX: 191, footY: 385 },
  { sx: 2147, sw: 324, anchorX: 184, footY: 385 },
];

export const KARMA_JUMP_FRAMES: readonly KarmaFrame[] = [
  { sx: 61, sw: 298, anchorX: 152, footY: 488 },
  { sx: 481, sw: 297, anchorX: 158, footY: 440 },
  { sx: 909, sw: 281, anchorX: 153, footY: 432 },
  { sx: 1333, sw: 274, anchorX: 150, footY: 465 },
  { sx: 1754, sw: 272, anchorX: 148, footY: 504 },
  { sx: 2160, sw: 299, anchorX: 150, footY: 491 },
];

export const KARMA_ATTACK_FRAMES: readonly KarmaFrame[] = [
  { sx: 0, sw: 245, anchorX: 142, footY: 407 },
  { sx: 288, sw: 320, anchorX: 169, footY: 407 },
  // Keep the casting hands, not the duplicate orbs baked to their right.
  { sx: 614, sw: 309, anchorX: 159, footY: 409 },
  { sx: 998, sw: 303, anchorX: 156, footY: 411 },
  { sx: 1436, sw: 250, anchorX: 152, footY: 411 },
  { sx: 1784, sw: 246, anchorX: 129, footY: 410 },
];

export const KARMA_SKILL_FRAMES: readonly KarmaFrame[] = [
  { sx: 0, sw: 282, anchorX: 158, footY: 410 },
  { sx: 284, sw: 351, anchorX: 162, footY: 411 },
  { sx: 635, sw: 331, anchorX: 138, footY: 412 },
  { sx: 966, sw: 485, anchorX: 140, footY: 411 },
  { sx: 1451, sw: 284, anchorX: 149, footY: 411 },
  { sx: 1785, sw: 245, anchorX: 128, footY: 410 },
];

export const KARMA_HIT_FRAMES: readonly KarmaFrame[] = [
  { sx: 44, sw: 300, anchorX: 165, footY: 407 },
  { sx: 402, sw: 309, anchorX: 152, footY: 407 },
  { sx: 771, sw: 263, anchorX: 125, footY: 401 },
  { sx: 1108, sw: 264, anchorX: 140, footY: 411 },
  { sx: 1456, sw: 233, anchorX: 129, footY: 408 },
  { sx: 1784, sw: 246, anchorX: 130, footY: 410 },
];

export const KARMA_FRAMES: Record<KarmaAnimKind, readonly KarmaFrame[]> = {
  idle: KARMA_IDLE_FRAMES,
  move: KARMA_MOVE_FRAMES,
  jump: KARMA_JUMP_FRAMES,
  attack: KARMA_ATTACK_FRAMES,
  skill: KARMA_SKILL_FRAMES,
  hit: KARMA_HIT_FRAMES,
};

export function getKarmaJumpProgressFromVy(vy: number): number {
  if (vy < -320) return 0.2;   // frame 1: rising
  if (vy < 120) return 0.38;   // frame 2: apex float
  if (vy < 360) return 0.56;   // frame 3: early fall
  return 0.72;                 // frame 4: descending
}

export function getKarmaIdleFrameIndex(time: number): number {
  const count = KARMA_IDLE_FRAMES.length;
  return ((Math.floor(Math.max(0, time) * KARMA_SHEETS.idle.fps) % count) + count) % count;
}

export function getKarmaFrameIndex(kind: KarmaAnimKind, time: number, progress?: number): number {
  const count = KARMA_FRAMES[kind].length;
  if (progress !== undefined) {
    return Math.min(count - 1, Math.max(0, Math.floor(Math.max(0, Math.min(0.999, progress)) * count)));
  }
  return ((Math.floor(Math.max(0, time) * KARMA_SHEETS[kind].fps) % count) + count) % count;
}

/** The spell sheet bakes the cast blast over the hand; use the matching
 *  clean cast poses in the action frames, retaining the spell's start/end. */
export function resolveKarmaPose(kind: KarmaAnimKind, frameIndex: number): KarmaAnimKind {
  return kind === 'skill' && frameIndex > 0 && frameIndex < 5 ? 'attack' : kind;
}

function clipKarmaAttackFx(
  ctx: CanvasRenderingContext2D, index: number, x: number, y: number,
  width: number, height: number, scale: number,
): void {
  const clips: Partial<Record<number, [number, number, number, number]>> = {
    // Left or right sprite strips that still contain neighboring blast pixels.
    2: [0, 102, 309, 198],
    3: [22, 110, 303, 150],
    4: [50, 198, 250, 98],
  };
  const strip = clips[index];
  if (!strip) return;
  const [left, top, right, h] = strip.map(n => n * scale);
  ctx.beginPath();
  ctx.rect(x, y, width, top);
  if (index === 2 || index === 3) {
    const aboveHand = 49 * scale;
    ctx.rect(x + left, y + top, right - left - 25 * scale, aboveHand);
    ctx.rect(x + left, y + top + aboveHand, right - left, h - aboveHand);
  } else {
    ctx.rect(x + left, y + top, right - left, h);
  }
  ctx.rect(x, y + top + h, width, height - top - h);
  ctx.clip();
}

const shenRunComposites = new Map<number, HTMLCanvasElement>();

function drawPinnedShenRun(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  pose: ShenPose, size: number, time: number,
): void {
  const legSheet = getCachedImage(SHEN_RUN_LEGS_SRC);
  const { torso, legs } = getShenRunLayers(pose, time, image.naturalWidth, legSheet?.naturalWidth);
  const scale = size / SHEN_SHEETS.move.bodyHeight;
  const x = -torso.anchorX * scale, y = -torso.footY * scale;
  const w = torso.sw * scale, h = image.naturalHeight * scale;
  const drawLayers = (c: CanvasRenderingContext2D, dx: number, dy: number, width: number, height: number, ratio: number) => {
    // Follow the waist on the left, but cut below both arms on the right.
    for (const [isLegs, frame] of [[true, legs], [false, torso]] as const) {
      c.save();
      c.beginPath();
      c.moveTo(dx, isLegs ? dy + height : dy);
      c.lineTo(dx + width, isLegs ? dy + height : dy);
      for (const [sx, sy] of [[512, 335], [325, 335], [288, 310], [0, 310]]) {
        c.lineTo(dx + width * sx / 512, dy + ratio * sy);
      }
      c.closePath();
      c.clip();
      const source = isLegs && legSheet ? legSheet : image;
      c.drawImage(source, frame.sx, 0, frame.sw, source.naturalHeight, dx, dy, width, height);
      c.restore();
    }
  };
  if (!legSheet || torso.sw !== 512 || image.naturalHeight !== 535 || typeof document === 'undefined') {
    drawLayers(ctx, x, y, w, h, scale);
    return;
  }
  let composite = shenRunComposites.get(legs.index);
  if (!composite) {
    composite = document.createElement('canvas');
    composite.width = torso.sw;
    composite.height = image.naturalHeight;
    const layer = composite.getContext('2d');
    if (!layer) { drawLayers(ctx, x, y, w, h, scale); return; }
    drawLayers(layer, 0, 0, composite.width, composite.height, 1);
    shenRunComposites.set(legs.index, composite);
  }
  drawShenRunFabric(ctx, composite, x, y, scale, time, pose.speed ?? 210);
}

export function drawIonianModel(
  ctx: CanvasRenderingContext2D, ally: IonianAlly, x: number, floor: number, size: number,
  facing: number, active: boolean, bob = 0, running = false, time = 0,
  karmaAnim?: { kind: KarmaAnimKind; progress?: number; frame?: number; speed?: number },
  shenAirborneClearance?: number,
  irelia?: { onGround?: boolean; vy?: number; hit?: boolean; defeatAge?: number; owner?: object; rCast?: { elapsed: number; duration: number }; thrust?: number; bladeLead?: number; wOrbit?: number; wHoldElapsed?: number; wFinishing?: boolean; wFinishBody?: IreliaBodyFrameIndex; basic?: { pose: IreliaBasicPose; x: number; y: number } },
  shenArms: ShenWeaponPose = 'sheathed',
) {
  const resolvedKarmaKind: KarmaAnimKind = karmaAnim?.kind ?? (running ? 'move' : active ? 'skill' : 'idle');
  const frameIndex = getKarmaFrameIndex(resolvedKarmaKind, time, karmaAnim?.progress);
  const poseKind = resolveKarmaPose(resolvedKarmaKind, frameIndex);
  if (ally === 'karma') prewarmKarmaQFireballs();
  const karmaSheetDef = ally === 'karma' ? KARMA_SHEETS[poseKind] : null;
  const karmaSheet = karmaSheetDef ? getCachedImage(karmaSheetDef.src) : null;
  if (ally === 'shen' && !shenSheetsPreloaded) {
    for (const sheet of Object.values(SHEN_SHEETS)) getCachedImage(sheet.src);
    getCachedImage(SHEN_RUN_LEGS_SRC);
    shenSheetsPreloaded = true;
  }
  const shenPose = ally === 'shen' ? karmaAnim ?? { kind: running ? 'move' : active ? 'skill' : 'idle' } as const : undefined;
  const shenDef = shenPose && SHEN_SHEETS[shenPose.kind];
  const shenSheet = shenDef && getCachedImage(shenDef.src);
  const strip = ally === 'irelia' || karmaSheet || shenSheet ? null : getCachedImage(`${ROOT}/${ally}.webp`);
  const color = ally === 'irelia' ? '#82cef0' : ally === 'karma' ? '#aaf6be' : '#6f87d4';
  const groundOffset = ally === 'karma' ? 3 : 0;
  ctx.save();
  ctx.translate(x, floor);
  ctx.fillStyle = 'rgba(13,15,20,.40)';
  ctx.beginPath(); ctx.ellipse(0, groundOffset ? 1.5 : .6, size * .27, size * (groundOffset ? .04 : .027), 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bob);
  ctx.scale(facing, 1);
  const orbit = ally === 'irelia' && irelia?.wOrbit === undefined && irelia?.defeatAge === undefined && !irelia?.wFinishing && !(irelia?.rCast && ireliaRBodyPose(irelia.rCast.elapsed, irelia.rCast.duration).launched)
    ? ireliaBladePoses(irelia?.owner ? ireliaBladeAge(irelia.owner, time) : time)
    : undefined;
  const thrust = irelia?.thrust ?? 0;
  const bladeLead = irelia?.bladeLead ?? thrust;
  const basic = irelia?.basic;
  const blades = irelia?.wOrbit !== undefined ? ireliaWBladeOrbit(irelia.wOrbit, IRELIA_W_HELD_ORBIT_SCALE)
    : orbit && bladeLead > 0 ? ireliaQBladeFormation(orbit, bladeLead)
    : orbit && basic ? ireliaBasicBladeFormation(orbit, basic.pose, basic.x, basic.y) : orbit;
  const afterimage = irelia?.wOrbit !== undefined ? ireliaWBladeAfterimage(irelia.wOrbit, IRELIA_W_HELD_ORBIT_SCALE) : undefined;
  const drawWAfterimage = (front: boolean) => {
    if (!afterimage) return;
    ctx.save();
    ctx.globalAlpha *= IRELIA_W_AFTERIMAGE_ALPHA;
    drawIreliaBlades(ctx, afterimage, size, front, IRELIA_W_BLADE_LENGTH);
    ctx.restore();
  };
  const wBladeLength = irelia?.wOrbit !== undefined ? IRELIA_W_BLADE_LENGTH : 1;
  const wShadow = irelia?.wOrbit !== undefined ? ireliaWShadowSegments(irelia.wOrbit, IRELIA_W_HELD_ORBIT_SCALE) : undefined;
  if (wShadow) drawIreliaWShadow(ctx, wShadow, size, false);
  drawWAfterimage(false);
  if (blades) drawIreliaBlades(ctx, blades, size, false, wBladeLength);
  const drawIreliaBody = () => {
    prewarmIreliaBasicBody();
    if (irelia?.rCast && irelia.defeatAge === undefined && drawIreliaRBody(ctx, size, irelia.rCast.elapsed, irelia.rCast.duration)) return true;
    if (thrust > .06) {
      ctx.save();
      ctx.transform(1, 0, -.31 * thrust, 1 - .19 * thrust, 0, 0);
      const drawn = drawIreliaSprite(ctx, thrust > .23 ? 'run' : 'idle', size,
        thrust > .23 ? (2.25 + Number(thrust > .88)) / 12 : time);
      ctx.restore();
      return drawn;
    }
    if (irelia?.wFinishBody !== undefined && drawIreliaBodyFrame(ctx, size, 'up', irelia.wFinishBody)) return true;
    if (basic && drawIreliaBasicBody(ctx, size, basic.pose.direction > 0 ? 'down' : 'up', basic.pose.p)) return true;
    return drawIreliaSprite(ctx, selectIreliaPose({
      defeatAge: irelia?.defeatAge, hit: irelia?.hit, active, holdingW: irelia?.wOrbit !== undefined, onGround: irelia?.onGround, running,
    }), size, time, irelia?.vy, irelia?.defeatAge, irelia?.wHoldElapsed);
  };
  if (ally === 'irelia' && drawIreliaBody()) {
    // Irelia uses the new model only; the legacy strip is never requested.
  } else if (karmaSheet && karmaSheetDef) {
    const frame = KARMA_FRAMES[poseKind][frameIndex];
    const scale = size / karmaSheetDef.bodyHeight;
    const drawW = frame.sw * scale;
    const drawH = karmaSheet.naturalHeight * scale;
    const drawX = -frame.anchorX * scale;
    const drawY = -frame.footY * scale + groundOffset;
    if (poseKind === 'attack') clipKarmaAttackFx(ctx, frameIndex, drawX, drawY, drawW, drawH, scale);
    ctx.drawImage(karmaSheet, frame.sx, 0, frame.sw, karmaSheet.naturalHeight, drawX, drawY, drawW, drawH);
  } else if (shenPose && shenSheet && shenDef) {
    drawShenScabbard(ctx,size,shenPose,shenArms !== 'steel');
    if (shenPose.kind === 'move') {
      drawPinnedShenRun(ctx, shenSheet, shenPose, size, time);
      if (shenArms === 'spirit') drawShenHeldEcho(ctx,shenPose,0,size);
    } else {
      const f = getShenFrame(shenPose, time, shenSheet.naturalWidth);
      const scale = size / shenDef.bodyHeight;
      const anchorY = shenPose.kind === 'jump' && shenAirborneClearance !== undefined
        ? getShenAirborneAnchor(f, scale, shenAirborneClearance) : f.footY;
      const composite = shenWeaponFrame(shenSheet,shenPose,f,shenArms);
      ctx.drawImage(composite ?? shenSheet, composite ? 0 : f.sx, 0, f.sw, shenSheet.naturalHeight,
        -f.anchorX * scale, -anchorY * scale, f.sw * scale, shenSheet.naturalHeight * scale);
      if (shenArms === 'spirit') drawShenHeldEcho(ctx,shenPose,f.index,size);
    }
  } else if (strip) {
    const cell = strip.naturalWidth / 3;
    // The packed feet are at row 239 of 244, not at the bottom of the cell.
    const footY = (239 / 244) * size - groundOffset;
    ctx.drawImage(strip, (running ? 1 : active ? 2 : 0) * cell, 0, cell, strip.naturalHeight,
      -size * .59, -footY, size * 1.18, size);
  } else {
    ctx.beginPath(); ctx.roundRect(-14, -size * .72, 28, size * .66, 8); ctx.fillStyle = color; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -size * .8, 12, 0, Math.PI * 2); ctx.fill();
  }
  if (wShadow) drawIreliaWShadow(ctx, wShadow, size, true);
  drawWAfterimage(true);
  if (blades) drawIreliaBlades(ctx, blades, size, true, wBladeLength);
  ctx.restore();
}

function drawAllyHealthBar(
  ctx: CanvasRenderingContext2D,
  ally: BridgeAllyState,
  x: number,
  floor: number,
  size: number,
) {
  const ratio = Math.max(0, Math.min(1, ally.hp / Math.max(1, ally.maxHp)));
  const barW = 54;
  const barH = 6;
  const topY = floor - size - 14;
  const baseColor = ally.id === 'irelia' ? '#38bdf8' : ally.id === 'shen' ? '#818cf8' : '#4ade80';
  const fillColor = ally.hitFlashTimer > 0 ? '#ffffff' : ratio < 0.35 ? '#f87171' : baseColor;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px "Beaufort for LoL", Georgia, serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeText(ally.name, x, topY - 4);
  ctx.fillStyle = ally.hitFlashTimer > 0 ? '#fecaca' : '#f1f5f9';
  ctx.fillText(ally.name, x, topY - 4);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x - barW / 2, topY, barW, barH, 3);
  ctx.fill();

  if (ratio > 0) {
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.roundRect(x - barW / 2 + 1, topY + 1, Math.max(0, (barW - 2) * ratio), barH - 2, 2);
    ctx.fill();
  }

  ctx.strokeStyle = ally.hitFlashTimer > 0 ? 'rgba(254, 202, 202, 0.95)' : 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - barW / 2, topY, barW, barH, 3);
  ctx.stroke();
  ctx.restore();
}

function drawAllyUnit(
  ctx: CanvasRenderingContext2D,
  id: BridgeAllyId,
  ally: BridgeAllyState | undefined,
  x: number,
  floor: number,
  size: number,
  active: boolean,
  running: boolean,
  showBar: boolean,
  time: number,
  karmaAnim?: { kind: KarmaAnimKind; progress?: number; frame?: number; speed?: number },
  airborne = false,
) {
  const defeated = Boolean(ally && (ally.defeated || ally.hp <= 0));
  const hitFlash = Boolean(ally && ally.hitFlashTimer > 0);
  const defeatAge = id === 'irelia' && ally ? ireliaDefeatAge(ally, defeated, time) : undefined;
  ctx.save();
  if (defeated) {
    ctx.globalAlpha = defeatAge === undefined ? 0.32 : Math.max(0.32, 1 - defeatAge);
    drawIonianModel(ctx, id, x, id === 'irelia' ? floor : floor + 4, size,
      id === 'irelia' ? ally?.facing ?? 1 : 1, false, 0, false, time, karmaAnim, undefined, { defeatAge });
    ctx.restore();
    return;
  }
  if (hitFlash) {
    ctx.filter = 'brightness(1.55)';
  }
  drawIonianModel(ctx, id, x, floor, size, ally?.facing ?? 1, active, 0, running, time, karmaAnim, undefined, { hit: hitFlash, owner: ally, onGround: !airborne });
  ctx.restore();
  const shield = ally?.barrier && time < ally.barrier.expiresAt ? ally.barrier.amount : 0;
  const drawnShield = drawKarmaEShield(ctx, ally?.karmaEShieldVisual, shield, time, x, floor, size);
  if (shield > 0 && !drawnShield) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, floor - size * 0.48, size * 0.34, size * 0.47, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110,231,183,0.14)';
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (showBar && ally) {
    drawAllyHealthBar(ctx, ally, x, floor, size);
  }
}

function speech(ctx: CanvasRenderingContext2D, x: number, y: number, speaker: string, line: string, cameraX: number, vw: number) {
  const w = Math.min(236, Math.max(150, vw - 24));
  const cx = Math.min(cameraX + vw - w / 2 - 8, Math.max(cameraX + w / 2 + 8, x));
  ctx.save();
  ctx.fillStyle = '#fff0d0'; ctx.strokeStyle = '#775344'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, y - 47, w, 49, 9); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 6, y + 1); ctx.lineTo(cx, y + 9); ctx.lineTo(cx + 7, y + 1); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#915a38'; ctx.font = 'bold 12px "Beaufort for LoL", Georgia, serif'; ctx.fillText(speaker, cx, y - 28, w - 16);
  ctx.fillStyle = '#34241d'; ctx.font = '13px "Beaufort for LoL", Georgia, serif'; ctx.fillText(line, cx, y - 9, w - 16);
  ctx.restore();
}

export function drawVillageShopkeeper(ctx: CanvasRenderingContext2D, npc: NpcDef, playerX: number, time = 0) {
  if (npc.id === 'merchant_hayun') {
    const image = getCachedImage(HAYUN_NPC_SRC);
    if (image) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.27)';
      ctx.beginPath();
      ctx.ellipse(npc.x, npc.y, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const height = 97;
      ctx.translate(npc.x, npc.y);
      ctx.scale(playerX >= npc.x ? -1 : 1, 1);
      drawHayunIdle(ctx, image, height, time);
      ctx.restore();
    }
  } else {
    const ally = (npc.id === 'merchant_shen' || npc.id === 'temple_shen') ? 'shen' : (npc.id === 'merchant_irelia' || npc.id === 'border_irelia') ? 'irelia' : 'karma';
    drawIonianModel(ctx, ally, npc.x, npc.y, ally === 'irelia' ? IRELIA_BODY_SIZE : 94, playerX >= npc.x ? 1 : -1, false, 0, false, time, undefined, undefined, { owner: npc });
  }
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 13px "Beaufort for LoL", Georgia, serif'; ctx.fillStyle = '#aeeadf'; ctx.fillText(npc.name, npc.x, npc.y - 102); ctx.restore();
  return true;
}

export function drawBridgeAllies(
  ctx: CanvasRenderingContext2D, fight: BridgeAssist, time: number, cameraX: number, viewWidth: number,
  player: { x: number; y: number; w: number; h: number; onGround?:boolean }, floor: number,
  deckOffset: (x: number) => number = () => 0,
  projectDeck?: (x:number,y:number)=>number,
) {
  if (fight.enemy.retreatTime !== undefined && time - fight.enemy.retreatTime > 2.7) return;
  const elapsed = time - fight.startAt;
  const run = Math.min(1, Math.max(0, elapsed / BRIDGE_RUN_IN_SEC));
  const atk = Math.max(0, 1 - (time - fight.ireliaAt) / .38);
  const shield = time < fight.guardUntil && fight.guardHp > 0;
  const karmaCast = Math.max(0, 1 - (time - fight.karmaAt) / .52);
  const karmaShieldCast = Math.max(0, 1 - (time - (fight.karmaShieldAt ?? -Infinity)) / .44);
  const kx = getBridgeAllyX(fight, 'karma', time);
  const ix = getBridgeAllyX(fight, 'irelia', time);
  const sx = getBridgeAllyX(fight, 'shen', time);
  const feet = (id:BridgeAllyId,x:number) => {
    const ally=fight.allies?.[id];
    const foot=ally ? ally.y+ally.h : floor;
    return foot + (!fight.collapse && Math.abs(foot-floor)<2 ? deckOffset(x) : 0);
  };
  const iFloor = feet('irelia',ix), sFloor = feet('shen',sx), kFloor = feet('karma',kx);
  const showBars = fight.opened && fight.enemy.retreatTime === undefined;
  const allies = fight.allies;

  const tossed=!!fight.collapse || !fight.opened && iFloor < floor-3;
  const karmaAnim: { kind: KarmaAnimKind; progress?: number } =
    tossed ? { kind:'jump', progress:Math.min(.99,(elapsed-BRIDGE_BLAST_AT)/.72) }
    : allies?.karma.hitFlashTimer && allies.karma.hitFlashTimer > 0
      ? { kind: 'hit' }
      : karmaCast > 0 || karmaShieldCast > 0
      ? { kind: 'skill', progress: 1 - Math.max(karmaCast, karmaShieldCast) }
      : run < 1 || allies?.karma.moving
      ? { kind: 'move' }
      : { kind: 'idle' };
  if (fight.opened && allies) {
    for (const [id,x,foot] of [['irelia',ix,iFloor],['shen',sx,sFloor],['karma',kx,kFloor]] as const) {
      const ally=allies[id],brain=ally.brain;
      if(!brain) {drawAllyUnit(ctx,id,ally,x,foot,id==='karma'?91:88,false,Boolean(ally.moving),showBars,time,undefined,tossed);continue;}
      const size=id==='karma'?91:id==='shen'?90:IRELIA_BODY_SIZE;
      const barrier=ally.barrier&&time<ally.barrier.expiresAt?ally.barrier.amount:0;
      const karmaShield=barrier>0&&!!ally.karmaEShieldVisual;
      const defeated=ally.defeated||ally.hp<=0;
      const casterOffset=foot-(ally.y+ally.h);
      if(casterOffset){ctx.save();ctx.translate(0,casterOffset);}
      drawPlayableIonianChampion(ctx,id,{x:x-ally.w/2,y:ally.y,w:ally.w,h:ally.h,
        vx:ally.moving?(ally.facing??1)*200:0,vy:0,facing:ally.facing??1,onGround:!tossed,
        hitFlashTimer:ally.hitFlashTimer,defeatTimer:defeated?Math.max(.01,Math.min(.98,time-(ally.defeatedAt??time))):0},
        brain.visual,defeated||karmaShield?0:barrier,time,[fight.enemy],undefined,false,projectDeck?(x,y)=>projectDeck(x,y)-casterOffset:undefined);
      if(casterOffset)ctx.restore();
      if(karmaShield&&!defeated)drawKarmaEShield(ctx,ally.karmaEShieldVisual,barrier,time,x,foot,size);
      if(showBars&&!defeated)drawAllyHealthBar(ctx,ally,x,foot,size);
    }
  } else {
  drawAllyUnit(ctx, 'irelia', allies?.irelia, ix, iFloor, 86, atk > 0, run < 1 || Boolean(allies?.irelia.moving), showBars, time, undefined,tossed);
  const shenPose = tossed ? { kind:'jump' as const, progress:Math.min(.99,(elapsed-BRIDGE_BLAST_AT)/.72) }
    : (allies?.shen.hitFlashTimer ?? 0) > 0
    ? { kind: 'hit' as const, progress: 1 - (allies?.shen.hitFlashTimer ?? 0) / 0.2 }
    : undefined;
  drawAllyUnit(ctx, 'shen', allies?.shen, sx, sFloor, 88, shield || time - fight.shenAt < .4, run < 1 || Boolean(allies?.shen.moving), showBars, time, shenPose,tossed);
  drawAllyUnit(ctx, 'karma', allies?.karma, kx, kFloor, 91, karmaCast > 0, run < 1 || Boolean(allies?.karma.moving), showBars, time, karmaAnim,tossed);

  }
  if (!fight.opened) drawBridgeIntroShock(ctx,fight,time,floor);
  ctx.save();
  if (!fight.opened && karmaCast > 0 && (!allies || !allies.karma.defeated)) {
    const t = 1 - karmaCast;
    const end = fight.enemy.x + fight.enemy.w / 2;
    const px = kx + (end - kx) * Math.min(1, t * 1.63);
    const py = kFloor - 66 - Math.sin(t * Math.PI) * 54;
    const radius = 13 + t * 12;
    ctx.globalAlpha = Math.min(1, karmaCast * 1.8);
    const glow = ctx.createRadialGradient(px, py, 1, px, py, radius + 8);
    glow.addColorStop(0, '#e8ffe3'); glow.addColorStop(.43, '#8edf9e'); glow.addColorStop(1, 'rgba(50,195,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - radius - 8, py - radius - 8, 2 * (radius + 8), 2 * (radius + 8));
  }
  if (!fight.opened && atk > 0 && (!allies || !allies.irelia.defeated)) {
    ctx.globalAlpha = atk;
    const end = fight.enemy.x + fight.enemy.w / 2;
    for (let i = 0; i < 3; i++) {
      const px = ix + (end - ix) * (1 - atk) - i * 16;
      const py = iFloor - 43 - i * 11;
      ctx.fillStyle = '#b9f4fe';
      ctx.beginPath(); ctx.moveTo(px + 19, py); ctx.lineTo(px - 14, py - 3); ctx.lineTo(px - 7, py + 3); ctx.closePath(); ctx.fill();
    }
  }
  const playerFoot=player.y+player.h;
  const playerGuardOffset=!fight.collapse&&player.onGround!==false&&Math.abs(playerFoot-floor)<2?deckOffset(player.x+player.w/2):0;
  if (shield && fight.guardSource==='karma' && fight.playerKarmaShieldAt!==undefined) {
    drawKarmaEShield(ctx,{appliedAt:fight.playerKarmaShieldAt,expiresAt:fight.guardUntil},fight.guardHp,time,player.x+player.w/2,playerFoot+playerGuardOffset,88);
  } else if (shield) {
    ctx.globalAlpha = .68;
    ctx.strokeStyle = '#8fc9fb'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(player.x + player.w / 2, player.y + player.h / 2 + playerGuardOffset, 30, 42, 0, -.8, Math.PI * 1.7); ctx.stroke();
  }
  ctx.restore();

  if (fight.phaseScene) {
    const sequence=ATAKHAN_PHASE_LINES[fight.phaseScene.phase];
    const index=Math.min(sequence.length-1,Math.floor((time-fight.phaseScene.startAt)/(BRIDGE_PHASE_SCENE_SECONDS/sequence.length)));
    const utterance=sequence[Math.max(0,index)];
    const x=utterance.speaker==='Atakhan' ? fight.enemy.x+fight.enemy.w/2 : utterance.speaker==='Shen' ? sx : player.x+player.w/2;
    speech(ctx,x,floor-111,utterance.speaker,utterance.text,cameraX,viewWidth);
    return;
  }
  const line = Math.floor((elapsed - BRIDGE_RUN_IN_SEC) / BRIDGE_LINE_SEC);
  if (!fight.opened && elapsed >= BRIDGE_RUN_IN_SEC && line >= 0 && line < BRIDGE_LINES.length) {
    const dialog = BRIDGE_LINES[line];
    const x = line === 0 ? ix : line === 1 ? sx : line === 2 ? kx : player.x + player.w / 2;
    speech(ctx, x, floor - 105, dialog.speaker, dialog.text, cameraX, viewWidth);
  } else if (!fight.opened && elapsed >= BRIDGE_WINDUP_AT && elapsed < BRIDGE_BLAST_AT) {
    speech(ctx, fight.enemy.x + fight.enemy.w / 2, fight.enemy.y - 20, 'Atakhan', 'Khrrâ…!', cameraX, viewWidth);
  }
}

export function getShenQBladeOrbit(x: number, y: number, time: number, stacks: number) {
  return Array.from({ length: Math.min(3, Math.max(0, stacks)) }, (_, i) => {
    const phase = time * 4 + i * (Math.PI * 2 / 3);
    const depth = Math.sin(phase);
    return { x: x + Math.cos(phase) * 34, y: y + depth * 10, behind: depth < 0 };
  });
}

function drawShenQBlades(
  ctx: CanvasRenderingContext2D, blades: ReturnType<typeof getShenQBladeOrbit>, behind: boolean,
): void {
  ctx.save();
  ctx.fillStyle = '#a5b4fc';
  for (const blade of blades) {
    if (blade.behind !== behind) continue;
    ctx.beginPath();
    ctx.arc(blade.x, blade.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPlayableIonianChampion(
  ctx: CanvasRenderingContext2D,
  ally: IonianAlly,
  player: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy?: number;
    facing: 1 | -1;
    onGround: boolean;
    hitFlashTimer: number;
    defeatTimer: number;
  },
  allyState: {
    actionTimer: number;
    actionDuration: number;
    actionKind: 'none' | 'basic' | 'q' | 'w' | 'e' | 'r';
    hurtAnimTimer: number;
    ireliaQVisual?: IreliaQVisual;
    ireliaEPlacement?: IreliaEPlacement;
    ireliaECut?: IreliaECut;
    ireliaECutDelay?: number;
    ireliaWHold?: number;
    ireliaWReleased?: boolean;
    ireliaWFinish?: IreliaWFinish;
    ireliaBasicVisual?: IreliaBasicVisual;
    shenLandingTimer?: number;
    shenRunDistance?: number;
    karmaMantra: boolean;
    karmaMantraTimer?: number;
    karmaEShieldVisual?: KarmaEShieldVisual;
    karmaWTether?: { uid: number; remaining: number } | null;
    karmaMantraTether?: { uids: number[]; remaining: number } | null;
    shenEmpowerStacks: number;
    shenBasicEmpowered?: boolean;
    shenDomeTimer: number;
    shenBlade?: ShenBlade;
    shenWArming?: number;
    moveBoostTimer: number;
    beamEffect: { x1: number; y1: number; x2: number; y2: number; color: string; life: number; maxLife: number } | null;
    ringEffect: { x: number; y: number; radius: number; maxRadius: number; color: string; life: number; maxLife: number } | null;
  },
  shield: number,
  time: number,
  enemies: readonly EnemyEntity[] = [],
  shenAirborneClearance?: number,
  previewAnimation = false,
  effectDeckProjection?: (x:number,y:number)=>number,
) {
  const cx = player.x + player.w / 2;
  const floor = player.y + player.h;
  const running = player.onGround && Math.abs(player.vx) > 22;
  const active = allyState.actionTimer > 0;
  const size = ally === 'karma' ? 91 : ally === 'shen' ? 90 : IRELIA_BODY_SIZE;
  if (ally === 'karma') prewarmKarmaEShield();
  const logicalWFinish = ally === 'irelia' && player.defeatTimer <= 0 ? allyState.ireliaWFinish : undefined;
  const wFinish = logicalWFinish && effectDeckProjection ? { ...logicalWFinish,
    origin: { ...logicalWFinish.origin, y: logicalWFinish.origin.y + effectDeckProjection(logicalWFinish.origin.x, logicalWFinish.origin.y) },
    aim: { ...logicalWFinish.aim, y: logicalWFinish.aim.y + effectDeckProjection(logicalWFinish.aim.x, logicalWFinish.aim.y) },
  } : logicalWFinish;
  const wHome = { x: cx, y: floor };
  const wFinishPoses = wFinish ? sampleIreliaWFinish(wFinish, time, size, wHome) : undefined;
  const wOrbit = ally === 'irelia'
    ? ireliaWOrbitProgress(allyState.actionKind, allyState.actionTimer, allyState.actionDuration, player.defeatTimer > 0, allyState.ireliaWHold, allyState.ireliaWReleased)
    : undefined;
  const q = ally === 'irelia' && player.defeatTimer <= 0 &&
    (allyState.actionKind === 'q' || allyState.actionKind === 'none') ? allyState.ireliaQVisual : undefined;
  const dash = q ? sampleIreliaQVisual(q, time) : undefined;
  const dashOffset = q && dash ? effectDeckProjection?.(dash.x, q.floor) ?? 0 : 0;
  const swing = !dash && ally === 'irelia' && player.defeatTimer <= 0 &&
    (allyState.actionKind === 'basic' || allyState.actionKind === 'none') ? allyState.ireliaBasicVisual : undefined;
  const basic = swing ? sampleIreliaBasicVisual(swing, time) : undefined;
  const wFinishBody = wFinish && !dash && !basic && (allyState.actionKind === 'w' || allyState.actionKind === 'none')
    ? ireliaWFinishBodyIndex(wFinish, time) : undefined;
  const actionProgress = allyState.actionDuration > 0
    ? 1 - Math.max(0, Math.min(1, allyState.actionTimer / allyState.actionDuration))
    : 0;
  const karmaAnim: { kind: KarmaAnimKind; progress?: number } | undefined = ally !== 'karma'
    ? undefined
    : (player.hitFlashTimer > 0 || allyState.hurtAnimTimer > 0)
    ? { kind: 'hit', progress: allyState.hurtAnimTimer > 0 ? 1 - Math.min(1, allyState.hurtAnimTimer / 0.48) : undefined }
    : active && allyState.actionKind === 'basic'
    ? { kind: 'attack', progress: actionProgress }
    : active
    ? { kind: 'skill', progress: actionProgress }
    : !player.onGround
    ? { kind: 'jump', progress: getKarmaJumpProgressFromVy(player.vy ?? 0) }
    : running
    ? { kind: 'move' }
    : { kind: 'idle' };

  // Expanding shockwave ring effect (Karma R/E, Shen Q/R)
  if (allyState.ringEffect) {
    const r = allyState.ringEffect;
    const t = 1 - Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t) * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 5 * (1 - t) + 1.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y+(effectDeckProjection?.(r.x,r.y)??0), r.radius + (r.maxRadius - r.radius) * t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Show the actual range boundary, centered on the caster, only while W holds.
  if (ally === 'karma' && allyState.karmaWTether) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, player.y + player.h / 2, KARMA_TARGET_RANGE.w, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 197, 130, .8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Mantra W links living targets dynamically, rather than drawing a static cast.
  const tether = allyState.karmaMantraTether;
  if (ally === 'karma' && tether && tether.uids.length) {
    const y = player.y + player.h / 2;
    const progress = 1 - Math.max(0, tether.remaining / KARMA_W_LINK_SECONDS);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y, KARMA_MANTRA_W_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(167, 243, 208, .32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const enemy of enemies) {
      if (enemy.dead || !tether.uids.includes(enemy.uid)) continue;
      const ex = enemy.x + enemy.w / 2, ey = enemy.y + enemy.h / 2;
      if (Math.hypot(ex - cx, ey - y) > KARMA_MANTRA_W_RADIUS) continue;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(ex, ey+(effectDeckProjection?.(ex,ey)??0));
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3 + progress * 4;
      ctx.stroke();
      ctx.strokeStyle = '#d9f99d';
      ctx.lineWidth = 1 + progress;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tether / convergence beam (Karma W, Irelia E)
  if (allyState.beamEffect) {
    const b = allyState.beamEffect;
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 7 * alpha;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ally==='karma'?cx:b.x1, ally==='karma'?player.y+player.h*.45:b.y1+(effectDeckProjection?.(b.x1,b.y1)??0));
    ctx.lineTo(b.x2, b.y2+(effectDeckProjection?.(b.x2,b.y2)??0));
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5 * alpha;
    ctx.stroke();
    ctx.restore();
  }

  // Ground ring follows armed Mantra, not an independent cosmetic timer.
  if (ally === 'karma') {
    prewarmKarmaRGroundEffect();
    if (allyState.karmaMantra && player.defeatTimer <= 0) {
      const elapsed = KARMA_MANTRA_HOLD_SECONDS - (allyState.karmaMantraTimer ?? KARMA_MANTRA_HOLD_SECONDS);
      drawKarmaRGroundEffect(ctx, cx, floor, size, elapsed);
    }
  }

  // Karma speed boost trail
  if (allyState.moveBoostTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, player.y + player.h * 0.5, 28, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const showSpiritBlade = ally === 'shen' && player.defeatTimer <= 0;
  if (showSpiritBlade) {
    const recall = allyState.actionKind === 'q' && active && allyState.actionDuration > 0
      ? Math.sin(Math.PI * Math.min(1, allyState.actionTimer / allyState.actionDuration)) : 0;
    const anchor = allyState.shenBlade;
    const visibleAnchor = anchor && effectDeckProjection ? { ...anchor, y: anchor.y + effectDeckProjection(anchor.x, anchor.y) } : anchor;
    drawShenSpiritBlade(ctx, sampleShenSpiritBlade(cx, floor, size, player.facing, time, allyState.shenEmpowerStacks, recall, visibleAnchor), size);
  }
  const shenBlades = showSpiritBlade ? getShenQBladeOrbit(cx, player.y + 18, time, allyState.shenEmpowerStacks) : [];
  if (shenBlades.length) drawShenQBlades(ctx, shenBlades, true);

  ctx.save();
  if (player.defeatTimer > 0) ctx.globalAlpha = Math.max(0.2, 1 - player.defeatTimer);
  // Do not filter every W orbit trail segment on guarded hits (costly on mobile Canvas).
  if (player.hitFlashTimer > 0 && wOrbit === undefined) ctx.filter = 'brightness(1.55)';
  const shenPose = ally === 'shen' ? selectShenPose({ ...player, vy: player.vy ?? 0 }, allyState) : undefined;
  if (q) drawIreliaQPetals(ctx, q, time, size, effectDeckProjection);
  if (q && dash) {
    const visibleQ = effectDeckProjection && q.impact ? { ...q, impact: { ...q.impact, y: q.impact.y + effectDeckProjection(q.impact.x, q.impact.y) - dashOffset } } : q;
    ctx.save();
    ctx.translate(0, dashOffset);
    drawIreliaQVisual(ctx, visibleQ, dash, size);
    ctx.restore();
  }
  if (swing && basic) drawIreliaBasicArc(ctx, basic, swing.aim.x, swing.aim.y, size);
  drawIonianModel(ctx, ally, cx + (dash?.offsetX ?? 0), floor + dashOffset, size, dash?.facing ?? basic?.facing ?? (wFinishBody !== undefined ? wFinish?.facing : undefined) ?? player.facing,
    active && (ally !== 'irelia' || allyState.actionKind !== 'q'), 0, running, time,
    shenPose ?? karmaAnim, shenAirborneClearance, {
      onGround: player.onGround, vy: player.vy, hit: player.hitFlashTimer > 0 || allyState.hurtAnimTimer > 0,
      defeatAge: player.defeatTimer > 0 ? player.defeatTimer : undefined, owner: previewAnimation ? undefined : allyState, rCast: ally === 'irelia' && allyState.actionKind === 'r' && active ? { elapsed: Math.max(0, allyState.actionDuration - allyState.actionTimer), duration: allyState.actionDuration } : undefined, thrust: dash?.lean, bladeLead: dash?.bladeLead, wOrbit, wHoldElapsed: wOrbit !== undefined ? allyState.ireliaWHold : undefined, wFinishing: !!wFinishPoses, wFinishBody,
      basic: swing && basic ? { pose: basic,
        x: Math.min(1.65, Math.max(.34, (swing.aim.x - cx) * swing.facing / size)),
        y: Math.max(-1.30, Math.min(-.25, (swing.aim.y - floor) / size)),
      } : undefined,
    },
    shenWeaponPose(allyState.shenEmpowerStacks, active && allyState.actionKind === 'basic', allyState.shenBasicEmpowered));
  ctx.restore();
  if (wOrbit !== undefined && player.hitFlashTimer > 0) {
    // One localized flash; leaves the cast body pose and blade motion uninterrupted.
    ctx.save();
    ctx.globalAlpha *= Math.min(1,player.hitFlashTimer/.16)*.62;
    ctx.strokeStyle='#c2d8ff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(cx,player.y+player.h*.45,size*.29,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  if (ally === 'irelia' && player.defeatTimer <= 0) {
    const placement = allyState.ireliaEPlacement;
    const cut = allyState.ireliaECut;
    const visiblePlacement = placement && effectDeckProjection ? { ...placement, y1: placement.y1 + effectDeckProjection(placement.x1, placement.y1) } : placement;
    const visibleCut = cut && effectDeckProjection ? { ...cut, y1: cut.y1 + effectDeckProjection(cut.x1, cut.y1), y2: cut.y2 + effectDeckProjection(cut.x2, cut.y2) } : cut;
    drawIreliaE(ctx,time,size,visiblePlacement,visibleCut,allyState.ireliaECutDelay !== undefined);
  }
  if (wFinish && wFinishPoses) drawIreliaWFinish(ctx, wFinish, wFinishPoses, size, wHome);

  if (shenBlades.length) drawShenQBlades(ctx, shenBlades, false);

  // Shen Spirit's Refuge dome
  if (ally === 'shen' && (allyState.shenDomeTimer > 0 || allyState.shenWArming !== undefined)) {
    ctx.save();
    ctx.globalAlpha = (allyState.shenDomeTimer > 0 ? .40 : .16) + Math.sin(time * 8) * .06;
    ctx.fillStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const anchor = allyState.shenBlade;
    ctx.arc(anchor?.x ?? cx, anchor ? anchor.y + (effectDeckProjection?.(anchor.x, anchor.y) ?? 0) : player.y + player.h / 2, SHEN_W_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const drawnShield = ally === 'karma' && player.defeatTimer <= 0 &&
    drawKarmaEShield(ctx, allyState.karmaEShieldVisual, shield, time, cx, floor, size);
  // Generic shield outline, also used while the new sprite loads.
  if (shield > 0 && !drawnShield) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = ally === 'karma' ? '#6ee7b7' : ally === 'shen' ? '#93c5fd' : '#7dd3fc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, player.y + player.h * 0.48, 32, 44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBridgeIntroShock(ctx:CanvasRenderingContext2D,fight:BridgeAssist,time:number,floor:number):void {
  const elapsed=time-fight.startAt;
  const blastAge=elapsed-BRIDGE_BLAST_AT;
  const landAge=elapsed-BRIDGE_BOSS_LAND_AT;
  if (blastAge<0) return;
  ctx.save();
  if (blastAge<.64) {
    const t=blastAge/.64;
    const x=(fight.introBossStart ?? fight.enemy.x)-t*430;
    ctx.globalAlpha=(1-t)*.9;
    ctx.strokeStyle='#fda4af';
    ctx.shadowColor='#e11d48';
    ctx.shadowBlur=17;
    for(let i=0;i<3;i++) {
      ctx.lineWidth=5-i;
      ctx.beginPath();
      ctx.ellipse(x+i*21,floor-42,38+72*t-i*5,32+53*t-i*4,-.17,-Math.PI*.62,Math.PI*.90);
      ctx.stroke();
    }
  }
  if (elapsed>=BRIDGE_BOSS_LIFT_AT && landAge<0) {
    const x=fight.enemy.x+fight.enemy.w/2, y=fight.enemy.y+fight.enemy.h;
    ctx.globalAlpha=.25;
    ctx.fillStyle='#be123c';
    ctx.beginPath();
    ctx.ellipse(x,floor,36,7,0,0,Math.PI*2);
    ctx.fill();
    ctx.globalAlpha=.45;
    ctx.strokeStyle='#fb7185';
    ctx.lineWidth=2;
    for(let i=-1;i<=1;i++){
      ctx.beginPath(); ctx.moveTo(x+i*24,y-18); ctx.quadraticCurveTo(x+i*30+22,y-66,x+i*32+62,y-112); ctx.stroke();
    }
  }
  if (landAge>=0 && landAge<.32) {
    const t=landAge/.32, x=getBridgeIntroCenter()+128;
    ctx.globalAlpha=(1-t)*.84;
    ctx.shadowColor='#fb7185';
    ctx.shadowBlur=13;
    ctx.strokeStyle='#ffe4e6';
    for(let i=0;i<2;i++){
      ctx.lineWidth=3-i;
      ctx.beginPath();ctx.ellipse(x,floor,22+t*155+i*15,8+t*27+i*3,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
}

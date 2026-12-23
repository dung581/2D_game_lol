import { drawYoneOrbitAurora } from '../systems/karmaRGroundVisual';
import { drawYoneQ3ForwardWind, YONE_Q3_FORWARD_WIND_SRC } from '../systems/yoneQ3Visual';
import { tetherOrbit, tetherPetals } from './yoneTetherMotion';
import { drawYoneWShield, YONE_W_SHIELD_SRC } from './yoneWShield';
import { drawYoneSpiritIdle } from './yoneSpiritIdle';
import { drawYoneRWindTextures, loadYoneRWindTextures } from './yoneRWindTextures';
import type { BotMoveId, ChampionBotState } from '../championBot';
import type { RenderPlayerState } from '../renderer';
import { getCachedImage } from '../systems/imageCache';
import type { EnemyEntity, RegionDef } from '../types';
import {
  YONE_ASSETS,
  YONE_MOVES,
  YONE_Q3_DASH,
  YONE_R_DASH,
  YONE_R_PHASES,
  YONE_RECALL_WINDUP,
  YoneAction,
  YoneSpirit,
  YoneSpiritAnchor,
  hasYoneSpiritMark,
  isYoneExecuteReady,
  sampleYoneRecall,
} from '../yone';
import { YONE_FRAMES } from '../yoneFrames';
import { drawYoneWSprite, getYoneWFrameIndex, YONE_W_SPRITE_SRC } from './yoneWSprite';

export interface YoneRenderState {
  action: YoneAction | null;
  spirit: YoneSpiritAnchor | null;
  shield: number;
  wShieldRemaining?: number;
}

const YONE_Q3_GROUND_WIND_SRC = `${YONE_ASSETS}/q3-ground-wind.webp`;

const YONE_BOT_POSES: Partial<Record<BotMoveId, YoneAction['kind']>> = {
  q1: 'qLeft', q2: 'qRight', q3: 'q3', w: 'w', e: 'eStart', r: 'r', recall: 'eBack',
};

export function yoneBotPose(bot: ChampionBotState): YoneAction | null {
  const action = bot.action;
  if (!action) return null;
  const kind = action.move === 'basic' ? (bot.nextRight ? 'slashLeft' : 'slashRight') : YONE_BOT_POSES[action.move];
  if (!kind) return null;
  const duration = kind === 'eBack' ? action.spec.duration : YONE_MOVES[kind].duration;
  return { ...action, kind, duration, elapsed: action.elapsed / action.spec.duration * duration };
}

export function drawYoneSpiritMarks(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], spirit: YoneSpirit, offset?: (enemy:EnemyEntity)=>number): void {
  const icon = getCachedImage(`${YONE_ASSETS}/spirit-mark.png`);
  if (!icon) return;

  const size = 26;
  ctx.save();
  ctx.shadowColor = '#ff2959';
  for (const enemy of enemies) {
    if (!hasYoneSpiritMark(enemy, spirit)) continue;
    ctx.shadowBlur = isYoneExecuteReady(enemy, spirit) ? 12 : 5;
    const x = enemy.x + (enemy.w - size) / 2;
    ctx.drawImage(icon, x, enemy.y - 61 + (offset?.(enemy) ?? 0), size, size);
  }
  ctx.restore();
}

export const YONE_R_PETAL_LIFETIME = .54;
const WINDUP_BODY_BEAT = .17;

export function yoneRWindTravel(charge: number): number {
  const t = Math.max(0, Math.min(1, (charge - WINDUP_BODY_BEAT) / (1 - WINDUP_BODY_BEAT)));
  return .56 * t + .44 * t ** 2.7;
}

export function sampleYoneRWindupGlow(elapsed: number): number {
  const progress = elapsed / YONE_MOVES.r.strike.at;
  if (progress < 0 || progress >= 1) return 0;
  const ignition = Math.sin(Math.PI * Math.max(0, Math.min(1, progress / .48)));
  const bladeTension = Math.max(0, (progress - .56) / .44);
  return Math.max(.80 * ignition, .32 * bladeTension);
}

export function drawYoneRGround(
  ctx: CanvasRenderingContext2D,
  p: Pick<RenderPlayerState, 'w' | 'h'>,
  action: YoneAction,
  region: RegionDef,
  windTextures = loadYoneRWindTextures(),
  effectDeckProjection?: (x:number,y:number)=>number,
): void {
  const startX = action.x + p.w / 2;
  const strikeAt = YONE_MOVES.r.strike.at;
  const charge = Math.max(0, Math.min(1, action.elapsed / strikeAt));
  const sinceCut = action.elapsed - strikeAt;
  const destination = Math.max(0, Math.min(region.width, startX + action.facing * YONE_MOVES.r.strike.reach));
  const fullLength = Math.abs(destination - startX);
  const tipX = startX + (destination - startX) * yoneRWindTravel(charge);
  const left = Math.min(startX, tipX);
  const right = Math.max(startX, tipX);
  if (right - left < 1 || sinceCut >= YONE_R_PETAL_LIFETIME) return;
  // R travels horizontally at the snapshot height, even off the edge of a
  // platform. Never project the telegraph down onto the terrain below it.
  const foot = action.y + p.h;
  const surfaceAt = (x:number) => foot + (effectDeckProjection?.(x, foot) ?? 0);
  if (sinceCut >= 0) {
    drawYoneRPetals(ctx, startX, fullLength, fullLength, action.facing, surfaceAt, sinceCut);
    return;
  }
  const glowAlpha = .35 + .55 * charge;
  const length = right - left;

  ctx.save();
  ctx.globalAlpha = glowAlpha * (windTextures.some(Boolean) ? .24 : 1);
  // A single flat mist bed keeps both rails and the petals on the cast plane.
  const mistFoot = surfaceAt((left + right) / 2);
  const glow = ctx.createLinearGradient(0, mistFoot - 21, 0, mistFoot + 7);
  glow.addColorStop(0, 'rgba(164, 30, 64, 0)');
  glow.addColorStop(0.58, 'rgba(111, 21, 53, .14)');
  glow.addColorStop(0.82, 'rgba(246, 54, 86, .22)');
  glow.addColorStop(1, 'rgba(171, 14, 44, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(left, mistFoot - 21, length, 28);

  drawYoneRWindTextures(ctx, startX, length, action.facing, surfaceAt, charge, windTextures);
  ctx.restore();
  drawYoneRPetals(ctx, startX, fullLength, length, action.facing, surfaceAt, sinceCut);
}

function drawYoneRPetals(
  ctx: CanvasRenderingContext2D, startX: number, fullLength: number, visibleLength: number, facing: 1 | -1,
  surfaceAt: (x: number) => number, elapsed: number,
): void {
  const fade = Math.max(0, 1 - Math.max(0, elapsed) / YONE_R_PETAL_LIFETIME);
  ctx.save();
  for (let i = 0; i < 28; i++) {
    const along = (i + .5) / 28;
    const distance = fullLength * along;
    const size = 2.3 + (i * 29) % 39 / 10;
    if (elapsed < 0 && distance + size > visibleLength) continue;
    // Anchor to the full route, not the animated length. These are the same
    // petals both before and after the cut; nothing slides or teleports.
    const reveal = elapsed >= 0 ? 1 : Math.min(1, .46 + (visibleLength - distance - size) / 20);
    const t = Math.max(0, elapsed - (along * .095 + (i % 3) * .012));
    const anchor = startX + facing * distance;
    const drift = (45 + (i * 31) % 125) * t;
    const x = anchor + facing * drift + Math.sin(t * (10 + i % 5) + i) * Math.min(10, t * 42);
    const groundOffset = 2 + i % 4;
    const y = surfaceAt(anchor) - groundOffset - (87 + (i * 53) % 174) * t + 184 * t * t;
    const angle = i * 1.66 + t * (4.5 + i % 7) * facing;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = reveal * (.62 + .38 * Math.min(1, t * 28)) * fade ** .65;
    ctx.fillStyle = ['#ffb8d2', '#f97ba9', '#ffdfe9'][i % 3];
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.quadraticCurveTo(-size * .13, -size * .98, size * .92, -size * .41);
    ctx.lineTo(size * .55, -.05 * size); // a small notch on the petal
    ctx.lineTo(size, .27 * size);
    ctx.quadraticCurveTo(-size * .04, size * .70, -size, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawYoneRSlashTrail(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  p: RenderPlayerState,
  action: YoneAction
): void {
  const from = action.x + p.w / 2;
  const to = p.x + p.w / 2;
  const distance = to - from;
  const fade = 1 - Math.max(0, action.elapsed - YONE_R_DASH.endAt) / 0.28;
  if (action.elapsed <= YONE_MOVES.r.strike.at || Math.abs(distance) < 4 || fade <= 0) return;

  const y = action.y + p.h * 0.53;
  const gradient = ctx.createLinearGradient(from, y, to, y);
  gradient.addColorStop(0, 'rgba(191, 9, 49, 0)');
  gradient.addColorStop(0.55, 'rgba(244, 24, 68, 0.48)');
  gradient.addColorStop(1, 'rgba(255, 204, 218, 0.93)');
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(from, y + 5);
  ctx.lineTo(from + distance * 0.81, y - 12);
  ctx.lineTo(to, y - 5);
  ctx.lineTo(from + distance * 0.72, y + 13);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = gradient;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from + distance * 0.16, y + 18);
  ctx.lineTo(to, y + 9);
  ctx.moveTo(from + distance * 0.27, y - 13);
  ctx.lineTo(from + distance * 0.95, y - 18);
  ctx.stroke();

  const flash = Math.max(0, 1 - (action.elapsed - YONE_MOVES.r.strike.at) / .19);
  if (flash > 0) {
    const cross = (rise: number, core: string, halo: string) => {
      const offset = Math.max(8, (1 - flash) * 20);
      ctx.strokeStyle = core;
      ctx.shadowColor = halo;
      ctx.shadowBlur = 13;
      ctx.lineWidth = 1.25 + flash * 1.55;
      ctx.beginPath();
      ctx.moveTo(from + distance * .45, y + rise * offset);
      ctx.lineTo(to, y - rise * 18);
      ctx.stroke();
    };
    ctx.save();
    ctx.globalAlpha = fade * flash;
    ctx.globalCompositeOperation = 'screen';
    cross(1, '#f2fcff', '#7dd3fc');
    cross(-1, '#fff0e8', '#ff656e');
    ctx.restore();
  }
  const ghosts = Math.min(5, Math.floor(Math.abs(distance) / 30));
  ctx.shadowColor = '#fb3153';
  ctx.shadowBlur = 9;
  for (let i = 1; i <= ghosts; i++) {
    const progress = i / (ghosts + 1);
    ctx.globalAlpha = fade * (0.12 + progress * 0.26);
    drawYoneFrame(ctx, atlas, 'r3', 3 + Math.floor(progress * 3),
      from + distance * progress, action.y + p.h, action.facing);
  }
  ctx.restore();
}

function drawYoneQ3Wind(
  ctx: CanvasRenderingContext2D, p: RenderPlayerState, action: YoneAction, sheet: HTMLImageElement | null
): void {
  const { start, end } = YONE_Q3_DASH;
  if (!sheet || action.elapsed < start || action.elapsed >= end || !p.onGround) return;

  const progress = (action.elapsed - start) / (end - start);
  const frameWidth = sheet.naturalWidth / 6;
  const height = 15;
  const width = 137;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h);
  ctx.scale(action.facing, 1);
  ctx.globalAlpha *= 0.54 * Math.min(1, (1 - progress) * 7);
  ctx.drawImage(sheet, Math.floor(progress * 6) * frameWidth, 0, frameWidth, sheet.naturalHeight,
    -21, -height, width, height);
  ctx.restore();
}

function drawYoneQ3Ready(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayerState,
  sheet: HTMLImageElement | null,
  frame: number,
  alpha: number,
  frontHalf: boolean
): void {
  if (!sheet) return;
  const frameWidth = sheet.naturalWidth / 6;
  const ringWidth = 78;
  const ringHeight = 28;
  const cx = p.x + p.w / 2;
  const foot = p.y + p.h;

  ctx.save();
  if (frontHalf) {
    ctx.beginPath();
    ctx.rect(cx - ringWidth / 2 - 2, foot - 7, ringWidth + 4, ringHeight);
    ctx.clip();
  }
  ctx.globalAlpha = alpha * (frontHalf ? 0.72 : 1);
  ctx.drawImage(
    sheet,
    Math.max(0, Math.min(5, frame)) * frameWidth,
    0,
    frameWidth,
    sheet.naturalHeight,
    cx - ringWidth / 2,
    foot - ringHeight * 0.64,
    ringWidth,
    ringHeight
  );
  ctx.restore();
}

export function drawYone(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayerState,
  yone: YoneRenderState,
  time: number,
  effectDeckProjection?: (x:number,y:number)=>number,
): void {
  const cx = p.x + p.w / 2;
  const foot = p.y + p.h;
  const action = yone.action;
  const atlas = getCachedImage(`${YONE_ASSETS}/sprites.webp`);
  const wSheet = getCachedImage(YONE_W_SPRITE_SRC);
  loadYoneRWindTextures();
  const q3Wind = getCachedImage(YONE_Q3_FORWARD_WIND_SRC);
  const q3GroundWind = getCachedImage(YONE_Q3_GROUND_WIND_SRC);
  const wShieldSheet = getCachedImage(YONE_W_SHIELD_SRC);
  const q3ReadyGround = getCachedImage(YONE_ASSETS + '/q3-ready-ground.webp');
  const q3Ready = p.qStacks >= 2 && action?.kind !== 'q3';
  const q3ReadyFade = !q3Ready && p.q3ReadyFadeTimer > 0;
  const readyFrame = q3Ready
    ? p.qStackTimer >= 7.72
      ? Math.min(1, Math.floor((8 - p.qStackTimer) / 0.14))
      : 1 + Math.floor((8 - p.qStackTimer - 0.28) * 7) % 4
    : 5;
  const readyAlpha = q3Ready ? 0.76 : Math.min(0.76, p.q3ReadyFadeTimer / 0.24);

  ctx.save();
  if (p.onGround) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, foot, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (q3Ready || q3ReadyFade) {
    drawYoneQ3Ready(ctx, p, q3ReadyGround, readyFrame, readyAlpha, false);
    drawYoneOrbitAurora(ctx,cx,foot,91,time,Math.min(1,readyAlpha/.76),false);
  }
  if (!atlas) {
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(cx - 13, foot - 53, 26, 53);
    ctx.restore();
    return;
  }

  if (action?.kind === 'q3') drawYoneQ3Wind(ctx, p, action, q3GroundWind);
  if (action?.kind === 'r') drawYoneRSlashTrail(ctx, atlas, p, action);

  if (yone.spirit) {
    const logicalAnchor = yone.spirit;
    const anchor = effectDeckProjection ? { ...logicalAnchor, y: logicalAnchor.y + effectDeckProjection(logicalAnchor.x + p.w / 2, logicalAnchor.y + p.h) } : logicalAnchor;
    const anchorX = anchor.x + p.w / 2;
    const anchorY = anchor.y + p.h / 2;
    const spiritY = p.y + p.h / 2;
    const recalling = action?.kind === 'eBack';
    ctx.globalAlpha = recalling ? 0.96 : 0.72 + Math.sin(time * 12) * 0.12;
    drawYoneTether(ctx, atlas, anchorX, anchorY, cx, spiritY, recalling ? 20 : 14, time);
    ctx.globalAlpha = recalling ? .96 : .82 + Math.sin(time * 6) * .035;
    if (!drawYoneSpiritIdle(ctx, atlas, anchorX, anchor.y + p.h, anchor.facing, time)) {
      drawYoneFrame(ctx, atlas, 'spirit', 0, anchorX, anchor.y + p.h, anchor.facing);
    }
    if (recalling) {
      if (action.elapsed < YONE_RECALL_WINDUP) {
        const charge = action.elapsed / YONE_RECALL_WINDUP;
        ctx.fillStyle = '#ffd0dc';
        ctx.shadowColor = '#fb174c';
        ctx.shadowBlur = 13;
        ctx.beginPath();
        ctx.arc(anchorX + (cx - anchorX) * charge, anchorY + (spiritY - anchorY) * charge, 2 + charge * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        drawYoneRecallTrail(ctx, atlas, p, action, anchor);
      }
    }
    ctx.globalAlpha = 1;
  }

  const hasArtShield = wShieldSheet && drawYoneWShield(ctx, wShieldSheet, yone.shield, yone.wShieldRemaining ?? 0, cx, foot);
  if (yone.shield > 0 && !hasArtShield) {
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(251,113,133,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, foot - p.h * 0.5, 28, 39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  let pose: keyof typeof YONE_FRAMES = 'idle';
  let frame = Math.floor(time * 6) % YONE_FRAMES.idle.length;
  if (p.hp <= 0) {
    pose = 'defeat';
    frame = Math.floor((p.defeatTimer / 0.72) * YONE_FRAMES.defeat.length);
  } else if (action) {
    let progress = action.elapsed / action.duration;
    if (action.kind === 'r') {
      let phaseStart = 0;
      for (const phase of YONE_R_PHASES) {
        pose = phase.pose;
        progress = (action.elapsed - phaseStart) / (phase.end - phaseStart);
        if (action.elapsed < phase.end) break;
        phaseStart = phase.end;
      }
    } else if (action.kind === 'eBack') {
      pose = action.elapsed <= YONE_RECALL_WINDUP ? 'spirit' : 'jump';
      progress = 0.35 + progress * 0.36;
    } else if (action.kind === 'eStart') {
      pose = progress < 0.78 ? 'spirit' : 'idle';
    } else if (action.kind === 'q3') {
      const recovering = action.elapsed >= YONE_Q3_DASH.end;
      pose = recovering ? 'r4' : 'r3';
      const poseIndex = recovering ? 4 + (action.elapsed >= 0.39 ? 1 : 0) : action.elapsed < YONE_Q3_DASH.start ? 0 : 5;
      progress = poseIndex / YONE_FRAMES[pose].length;
    } else {
      pose = action.kind;
    }
    frame = Math.floor(progress * YONE_FRAMES[pose].length);
  } else if (p.hitFlashTimer > 0) {
    pose = 'hurt';
    frame = Math.floor((1 - Math.min(1, p.hitFlashTimer / 0.16)) * YONE_FRAMES.hurt.length);
  } else if (!p.onGround) {
    pose = 'jump';
    frame = p.vy < -220 ? 1 : p.vy < 60 ? 2 : p.vy < 300 ? 3 : 4;
  } else if (Math.abs(p.vx) > 22) {
    pose = 'run';
    frame = Math.floor(time * 12) % YONE_FRAMES.run.length;
  }
  if (yone.spirit || p.qStacks >= 2 || action?.kind === 'q3') {
    ctx.shadowColor = '#fb174c';
    ctx.shadowBlur = yone.spirit ? 13 : 9;
  }
  const rGlow = action?.kind === 'r' ? sampleYoneRWindupGlow(action.elapsed) : 0;
  if (rGlow > 0) {
    // A brief reflection on the body and blades, not a ring or a white plume.
    ctx.save();
    ctx.globalAlpha *= rGlow * .63;
    ctx.shadowColor = '#ff325c';
    ctx.shadowBlur = 9 + rGlow * 7;
    ctx.filter = 'sepia(1) saturate(5) hue-rotate(292deg) brightness(.92)';
    drawYoneFrame(ctx, atlas, pose, frame, cx - (action?.facing ?? p.facing) * rGlow * 3, foot, action?.facing ?? p.facing);
    ctx.restore();
  }
  const facing = action?.facing ?? p.facing;
  if (pose === 'w' && action?.kind === 'w' && wSheet) {
    drawYoneWSprite(ctx, wSheet, getYoneWFrameIndex(action.elapsed, action.duration), cx, foot, facing);
  } else {
    // Keep the model visible if the new sheet is still loading, without flashing the old horizontal sweep.
    drawYoneFrame(ctx, atlas, pose === 'w' ? 'idle' : pose, pose === 'w' ? 0 : frame, cx, foot, facing);
  }
  ctx.shadowBlur = 0;
  if (q3Ready || q3ReadyFade) {
    drawYoneQ3Ready(ctx, p, q3ReadyGround, readyFrame, readyAlpha, true);
    drawYoneOrbitAurora(ctx,cx,foot,91,time,Math.min(1,readyAlpha/.76),true);
  }
  if (action?.kind === 'q3') drawYoneQ3ForwardWind(ctx, q3Wind, p, action.facing, action.elapsed);

  if (action?.kind === 'r' && action.impacts.length) {
    const progress = (action.elapsed - YONE_MOVES.r.strike.at) / 0.47;
    if (progress < 1) {
      const [sx, sy, w, h] = YONE_FRAMES.rHit[Math.min(5, Math.floor(progress * 6))];
      ctx.globalAlpha = progress > 0.66 ? (1 - progress) / 0.34 : 1;
      for (const impact of action.impacts) {
        ctx.drawImage(atlas, sx, sy, w, h, impact.x - w * 0.27, impact.y - h * 0.27, w * 0.54, h * 0.54);
      }
    }
  }
  ctx.restore();
}

function drawYoneFrame(
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, pose: keyof typeof YONE_FRAMES,
  index: number, x: number, foot: number, facing: 1 | -1
): void {
  const frames = YONE_FRAMES[pose];
  const [sx, sy, w, h, center] = frames[Math.max(0, Math.min(index, frames.length - 1))];
  const scale = 0.57;
  ctx.save();
  ctx.translate(x, foot + 3);
  ctx.scale(facing * scale, scale);
  ctx.drawImage(atlas, sx, sy, w, h, -center, -h, w, h);
  ctx.restore();
}

function drawYoneRecallTrail(
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, p: RenderPlayerState, action: YoneAction, anchor: YoneSpiritAnchor
): void {
  ctx.save();
  ctx.shadowColor = '#fb174c';
  ctx.shadowBlur = 10;
  for (const delay of [0.15, 0.10, 0.05]) {
    const time = action.elapsed - delay;
    if (time <= YONE_RECALL_WINDUP) continue;
    const echo = sampleYoneRecall(action, anchor, time, action.duration);
    if (Math.hypot(echo.x - p.x, echo.y - p.y) < 5) continue;
    ctx.globalAlpha = 0.34 - delay * 1.4;
    drawYoneFrame(ctx, atlas, 'jump', 2, echo.x + p.w / 2, echo.y + p.h, action.facing);
  }
  ctx.restore();
}

export function drawYoneTether(
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, x: number, y: number, endX: number, endY: number, thickness: number, time: number
): void {
  const length = Math.hypot(endX - x, endY - y);
  if (length < 1) return;
  const [sx, sy, w, h] = YONE_FRAMES.tether[0];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(endY - y, endX - x));
  const alpha = ctx.globalAlpha;
  const radius = thickness * .76;
  const petals = tetherPetals(length, time, radius);
  const pieces = Math.min(320, Math.max(2, Math.ceil(length / 3)));
  ctx.lineCap = 'round';
  for (const front of [false, true]) {
    if (front) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(atlas, sx, sy, w, h, 0, -thickness / 2, length, thickness);
    }
    ctx.globalAlpha = alpha * (front ? .79 : .42);
    ctx.strokeStyle = front ? '#fb4f72' : '#9f1239';
    ctx.lineWidth = front ? 1.8 : 1.3;
    for (const offset of [0, Math.PI]) {
      ctx.beginPath();
      for (let i = 0; i < pieces; i++) {
        const start = length * i / pieces, end = length * (i + 1) / pieces;
        if ((tetherOrbit((start + end) / 2, length, time, radius, offset).depth >= 0) !== front) continue;
        ctx.moveTo(start, tetherOrbit(start, length, time, radius, offset).y);
        ctx.lineTo(end, tetherOrbit(end, length, time, radius, offset).y);
      }
      ctx.stroke();
    }
    for (const petal of petals) {
      if ((petal.depth >= 0) !== front) continue;
      ctx.save();
      ctx.globalAlpha = alpha * petal.envelope * (front ? .92 : .47);
      ctx.translate(petal.x, petal.y);
      ctx.rotate(petal.angle);
      ctx.scale(1, .48 + Math.abs(petal.depth) * .37);
      const r = petal.size;
      ctx.fillStyle = front ? '#fda4c4' : '#da5788';
      ctx.beginPath();
      ctx.moveTo(-r * .72, 0);
      ctx.quadraticCurveTo(0, -r * .8, r * .78, -r * .38);
      ctx.lineTo(r * .52, 0);
      ctx.lineTo(r * .82, r * .32);
      ctx.quadraticCurveTo(.05 * r, r * .82, -r * .72, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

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

export interface YoneRenderState {
  action: YoneAction | null;
  spirit: YoneSpiritAnchor | null;
  shield: number;
}

const YONE_Q3_WIND_SRC = `${YONE_ASSETS}/q3-wind.webp`;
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

export function drawYoneSpiritMarks(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], spirit: YoneSpirit): void {
  const icon = getCachedImage(`${YONE_ASSETS}/spirit-mark.png`);
  if (!icon) return;

  const size = 26;
  ctx.save();
  ctx.shadowColor = '#ff2959';
  for (const enemy of enemies) {
    if (!hasYoneSpiritMark(enemy, spirit)) continue;
    ctx.shadowBlur = isYoneExecuteReady(enemy, spirit) ? 12 : 5;
    const x = enemy.x + (enemy.w - size) / 2;
    ctx.drawImage(icon, x, enemy.y - 61, size, size);
  }
  ctx.restore();
}

export function drawYoneRGround(
  ctx: CanvasRenderingContext2D,
  p: Pick<RenderPlayerState, 'w' | 'h'>,
  action: YoneAction,
  region: RegionDef
): void {
  const startX = action.x + p.w / 2;
  const endX = Math.max(0, Math.min(region.width, startX + action.facing * YONE_MOVES.r.strike.reach));
  const left = Math.min(startX, endX);
  const right = Math.max(startX, endX);
  const foot = action.y + p.h;
  const castInAir = action.rGroundedAtCast === false;
  const surfaces = castInAir
    ? []
    : region.platforms.filter((plat) => plat.y >= foot - 3 && plat.x <= right && plat.x + plat.w >= left);
  const edges = [left, right];
  for (const plat of surfaces) {
    edges.push(Math.max(left, plat.x), Math.min(right, plat.x + plat.w));
  }
  edges.sort((a, b) => a - b);

  const surfaceAt = (x: number) => castInAir
    ? foot
    : surfaces.reduce(
      (y, plat) => x >= plat.x && x <= plat.x + plat.w ? Math.min(y, plat.y) : y,
      Math.max(foot, region.groundY)
    );
  const strikeAt = YONE_MOVES.r.strike.at;
  const charge = Math.min(1, action.elapsed / strikeAt);
  const cutFade = Math.max(0, action.elapsed - strikeAt) / (YONE_R_DASH.endAt - strikeAt);

  ctx.save();
  ctx.globalAlpha = (0.50 + charge * 0.48) * (1 - cutFade);
  for (let i = 1; i < edges.length; i++) {
    const from = edges[i - 1];
    const to = edges[i];
    if (to <= from) continue;
    const y = surfaceAt((from + to) / 2);
    const glow = ctx.createLinearGradient(0, y - 18, 0, y + 10);
    glow.addColorStop(0, 'rgba(255, 32, 70, 0)');
    glow.addColorStop(0.57, 'rgba(190, 18, 60, 0.88)');
    glow.addColorStop(0.73, 'rgba(251, 41, 67, 0.94)');
    glow.addColorStop(1, 'rgba(171, 14, 44, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(from, y - 18, to - from, 28);
    ctx.fillStyle = '#fb4664';
    ctx.fillRect(from, y - 2, to - from, 2);
  }

  ctx.beginPath();
  for (let distance = 26; distance + 14 < right - left; distance += 31) {
    const x = startX + action.facing * distance;
    const y = surfaceAt(x) - 7;
    ctx.moveTo(x - action.facing * 4, y - 4);
    ctx.lineTo(x, y);
    ctx.lineTo(x - action.facing * 4, y + 4);
  }
  ctx.strokeStyle = 'rgba(255, 170, 184, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const y = surfaceAt(endX);
  ctx.strokeStyle = '#ffb4c4';
  ctx.shadowColor = '#ff345a';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(endX, y - 19);
  ctx.lineTo(endX, y + 3);
  ctx.moveTo(endX - action.facing * 10, y - 16);
  ctx.lineTo(endX, y - 8);
  ctx.lineTo(endX - action.facing * 10, y);
  ctx.stroke();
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
  ctx: CanvasRenderingContext2D, p: RenderPlayerState, action: YoneAction, sheet: HTMLImageElement | null, ground: boolean
): void {
  const { start, end } = YONE_Q3_DASH;
  if (!sheet || action.elapsed < start || action.elapsed >= end || (ground && !p.onGround)) return;

  const progress = (action.elapsed - start) / (end - start);
  const frameWidth = sheet.naturalWidth / 6;
  const height = ground ? 15 : Math.min(36, p.h * 0.5);
  const width = ground ? 137 : 158;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h);
  ctx.scale(action.facing, 1);
  ctx.globalAlpha *= (ground ? 0.54 : 0.95) * Math.min(1, (1 - progress) * 7);
  ctx.drawImage(sheet, Math.floor(progress * 6) * frameWidth, 0, frameWidth, sheet.naturalHeight,
    ground ? -21 : 58, ground ? -height : -p.h * 0.40 - height / 2, width, height);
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
  time: number
): void {
  const cx = p.x + p.w / 2;
  const foot = p.y + p.h;
  const action = yone.action;
  const atlas = getCachedImage(`${YONE_ASSETS}/sprites.webp`);
  const q3Wind = getCachedImage(YONE_Q3_WIND_SRC);
  const q3GroundWind = getCachedImage(YONE_Q3_GROUND_WIND_SRC);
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
  }
  if (!atlas) {
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(cx - 13, foot - 53, 26, 53);
    ctx.restore();
    return;
  }

  if (action?.kind === 'q3') drawYoneQ3Wind(ctx, p, action, q3GroundWind, true);
  if (action?.kind === 'r') drawYoneRSlashTrail(ctx, atlas, p, action);

  if (yone.spirit) {
    const anchor = yone.spirit;
    const anchorX = anchor.x + p.w / 2;
    const anchorY = anchor.y + p.h / 2;
    const spiritY = p.y + p.h / 2;
    const recalling = action?.kind === 'eBack';
    ctx.globalAlpha = recalling ? 0.96 : 0.72 + Math.sin(time * 12) * 0.12;
    drawYoneTether(ctx, atlas, anchorX, anchorY, cx, spiritY, recalling ? 20 : 14);
    drawYoneFrame(ctx, atlas, 'spirit', 0, anchor.x + p.w / 2, anchor.y + p.h, anchor.facing);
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

  if (yone.shield > 0) {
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
  drawYoneFrame(ctx, atlas, pose, frame, cx, foot, action?.facing ?? p.facing);
  ctx.shadowBlur = 0;
  if (q3Ready || q3ReadyFade) {
    drawYoneQ3Ready(ctx, p, q3ReadyGround, readyFrame, readyAlpha, true);
  }
  if (action?.kind === 'q3') drawYoneQ3Wind(ctx, p, action, q3Wind, false);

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

function drawYoneTether(
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, x: number, y: number, endX: number, endY: number, thickness: number
): void {
  const [sx, sy, w, h] = YONE_FRAMES.tether[0];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(endY - y, endX - x));
  ctx.drawImage(atlas, sx, sy, w, h, 0, -thickness / 2, Math.hypot(endX - x, endY - y), thickness);
  ctx.restore();
}

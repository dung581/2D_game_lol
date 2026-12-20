import type { NpcDef } from '../types';
import { BRIDGE_LINES, BRIDGE_LINE_SEC, BRIDGE_RUN_IN_SEC, BRIDGE_WINDUP_AT, type BridgeAssist } from './bridgeEncounter';
import { getCachedImage } from './imageCache';

export type IonianAlly = 'irelia' | 'shen' | 'karma';
const ROOT = '/assets/ionia-allies';

export function drawIonianModel(
  ctx: CanvasRenderingContext2D, ally: IonianAlly, x: number, floor: number, size: number,
  facing: number, active: boolean, bob = 0, running = false,
) {
  const strip = getCachedImage(`${ROOT}/${ally}.webp`);
  const color = ally === 'irelia' ? '#82cef0' : ally === 'karma' ? '#aaf6be' : '#6f87d4';
  ctx.save();
  ctx.translate(x, floor);
  ctx.fillStyle = 'rgba(13,15,20,.40)';
  ctx.beginPath(); ctx.ellipse(0, .6, size * .27, size * .027, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bob);
  ctx.scale(facing, 1);
  if (strip) {
    const cell = strip.naturalWidth / 3;
    // The packed feet are at row 239 of 244, not at the bottom of the cell.
    const footY = (239 / 244) * size;
    ctx.drawImage(strip, (running ? 1 : active ? 2 : 0) * cell, 0, cell, strip.naturalHeight,
      -size * .59, -footY, size * 1.18, size);
  } else {
    ctx.beginPath(); ctx.roundRect(-14, -size * .72, 28, size * .66, 8); ctx.fillStyle = color; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -size * .8, 12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function speech(ctx: CanvasRenderingContext2D, x: number, y: number, speaker: string, line: string, cameraX: number, vw: number) {
  const w = Math.min(236, Math.max(150, vw - 24));
  const cx = Math.min(cameraX + vw - w / 2 - 8, Math.max(cameraX + w / 2 + 8, x));
  ctx.save();
  ctx.fillStyle = '#fff0d0'; ctx.strokeStyle = '#775344'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, y - 47, w, 49, 9); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 6, y + 1); ctx.lineTo(cx, y + 9); ctx.lineTo(cx + 7, y + 1); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#915a38'; ctx.font = 'bold 12px Georgia'; ctx.fillText(speaker, cx, y - 28, w - 16);
  ctx.fillStyle = '#34241d'; ctx.font = '13px Georgia'; ctx.fillText(line, cx, y - 9, w - 16);
  ctx.restore();
}

export function drawVillageShopkeeper(ctx: CanvasRenderingContext2D, npc: NpcDef, playerX: number) {
  if (npc.id === 'elder_souma') return false;
  const ally = npc.id === 'merchant_shen' ? 'shen' : npc.id === 'merchant_irelia' ? 'irelia' : 'karma';
  drawIonianModel(ctx, ally, npc.x, npc.y, 94, playerX >= npc.x ? 1 : -1, false);
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 13px Georgia'; ctx.fillStyle = '#aeeadf'; ctx.fillText(npc.name, npc.x, npc.y - 102); ctx.restore();
  return true;
}

export function drawBridgeAllies(
  ctx: CanvasRenderingContext2D, fight: BridgeAssist, time: number, cameraX: number, viewWidth: number,
  player: { x: number; y: number; w: number; h: number }, floor: number,
  deckOffset: (x: number) => number = () => 0,
) {
  if (fight.enemy.retreatTime !== undefined && time - fight.enemy.retreatTime > 2.7) return;
  const elapsed = time - fight.startAt;
  const run = Math.min(1, Math.max(0, elapsed / BRIDGE_RUN_IN_SEC));
  const from = (1 - run) ** 1.3;
  const atk = Math.max(0, 1 - (time - fight.ireliaAt) / .38);
  const shield = time < fight.guardUntil && fight.guardHp > 0;
  const karmaCast = Math.max(0, 1 - (time - fight.karmaAt) / .52);
  const kx = fight.introX - 256 - from * 325;
  const ix = fight.introX - 77 - from * 275 + 25 * atk;
  const sx = fight.introX - 162 - from * 315;
  const iFloor = floor + deckOffset(ix), sFloor = floor + deckOffset(sx), kFloor = floor + deckOffset(kx);
  drawIonianModel(ctx, 'irelia', ix, iFloor, 86, 1, atk > 0, 0, run < 1);
  drawIonianModel(ctx, 'shen', sx, sFloor, 88, 1, shield, 0, run < 1);
  drawIonianModel(ctx, 'karma', kx, kFloor, 91, 1, karmaCast > 0, 0, run < 1);
  ctx.save();
  if (karmaCast > 0) {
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
  if (atk > 0) {
    ctx.globalAlpha = atk;
    const end = fight.enemy.x + fight.enemy.w / 2;
    for (let i = 0; i < 3; i++) {
      const px = ix + (end - ix) * (1 - atk) - i * 16;
      const py = iFloor - 43 - i * 11;
      ctx.fillStyle = '#b9f4fe';
      ctx.beginPath(); ctx.moveTo(px + 19, py); ctx.lineTo(px - 14, py - 3); ctx.lineTo(px - 7, py + 3); ctx.closePath(); ctx.fill();
    }
  }
  if (shield) {
    ctx.globalAlpha = .68;
    ctx.strokeStyle = '#8fc9fb'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(player.x + player.w / 2, player.y + player.h / 2, 30, 42, 0, -.8, Math.PI * 1.7); ctx.stroke();
  }
  ctx.restore();

  const line = Math.floor((elapsed - BRIDGE_RUN_IN_SEC) / BRIDGE_LINE_SEC);
  if (!fight.opened && elapsed >= BRIDGE_RUN_IN_SEC && line >= 0 && line < BRIDGE_LINES.length) {
    const dialog = BRIDGE_LINES[line];
    const x = line === 0 ? ix : line === 1 ? sx : line === 2 ? kx : player.x + player.w / 2;
    speech(ctx, x, floor - 105, dialog.speaker, dialog.text, cameraX, viewWidth);
  } else if (!fight.opened && elapsed >= BRIDGE_WINDUP_AT) {
    speech(ctx, fight.enemy.x + fight.enemy.w / 2, fight.enemy.y - 20, 'Atakhan', 'Khrrâ…!', cameraX, viewWidth);
  }
}

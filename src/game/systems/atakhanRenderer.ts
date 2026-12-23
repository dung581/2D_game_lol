import type { EnemyEntity } from '../types';
import { ATAKHAN_SPEECH_SEC, ATAKHAN_LIFT_SEC, ATAKHAN_OUTRO_SEC } from './atakhanStory';
import { getCachedImage } from './imageCache';
import { ATAKHAN_SKILLS } from './atakhanCombat';

/** World-space telegraphs use the same locked rectangles as damage checks. */
export function drawAtakhanAttack(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
  const a = e.atakhanAction;
  if (e.dead || !a) return;
  const progress = Math.min(1, a.elapsed / a.windup);
  const fade = a.resolved ? Math.max(0, 1 - (a.elapsed - a.windup) / .65) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = a.enraged ? '#fb7185' : '#fda4af';
  ctx.fillStyle = a.enraged ? 'rgba(190,18,60,.3)' : 'rgba(244,63,94,.18)';
  ctx.lineWidth = 2;
  if (a.kind === 'volley') {
    const y = a.originY - e.h / 2;
    const count = a.enraged ? 5 : 3;
    ctx.setLineDash([5, 6]);
    for (let i = 0; i < count; i++) {
      const angle = a.angle + (i - (count - 1) / 2) * .25;
      ctx.beginPath();
      ctx.moveTo(a.originX, y);
      ctx.lineTo(a.originX + Math.cos(angle) * 180, y + Math.sin(angle) * 180);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(a.originX, y, 8 + 15 * progress, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const z of a.zones) {
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(z.x, z.y + z.h - 3, z.w * progress, 3);
    if (a.kind === 'dive') {
      const cx=z.x+z.w/2, floor=z.y+z.h;
      ctx.beginPath();ctx.ellipse(cx,floor, z.w*.5,10+4*progress,0,0,Math.PI*2);ctx.stroke();
      if (a.resolved) {
        const age=Math.min(1,(a.elapsed-a.windup)/.45);
        ctx.beginPath();ctx.ellipse(cx,floor,42+112*age,8+26*age,0,0,Math.PI*2);ctx.stroke();
      }
    }
    if (a.resolved && a.kind === 'rupture') {
      for (let i = 0; i < 5; i++) {
        const x = z.x + z.w * (i + .5) / 5;
        ctx.beginPath();
        ctx.moveTo(x - 8, z.y + z.h);
        ctx.lineTo(x + 4, z.y + (i % 2) * 18);
        ctx.lineTo(x + 9, z.y + z.h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (a.resolved && a.kind === 'cleave') {
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(a.originX + a.facing * 15, z.y + 10 + i * 15);
        ctx.quadraticCurveTo(a.originX + a.facing * 150, z.y + 15 + i * 14,
          a.originX + a.facing * 160, z.y + 70 + i * 10);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(190,18,60,.22)';
  }
  ctx.textAlign = 'center';
  ctx.font = '700 11px "Beaufort for LoL", Georgia, serif';
  const label = (a.enraged ? 'CUỒNG NỘ · ' : '') + ATAKHAN_SKILLS[a.kind].name;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(7,11,20,.85)';
  ctx.fillRect(a.originX - w / 2, a.originY - e.h - 59, w, 18);
  ctx.fillStyle = '#fecdd3';
  ctx.fillText(label, a.originX, a.originY - e.h - 46);
  ctx.restore();
}

const STRIPS = '/assets/bosses/atakhan';
const CELL_W = 272;
const CELL_H = 256;
const BASELINE = 246;
const ATAKHAN_LAST_WORDS = 'Khrâ… vesh’na… thûm.';

function drawingFrame(e: EnemyEntity, time: number): { name: string; count: number; frame: number } {
  if (e.dead) return { name: 'retreat', count: 1, frame: 0 };
  if (e.aiState === 'windup') return { name: 'attack', count: 2, frame: 0 };
  if (e.aiState === 'recover' && e.aiTimer > .14) return { name: 'attack', count: 2, frame: 1 };
  if (e.hitFlashTimer > 0) return { name: 'hit', count: 1, frame: 0 };
  if (Math.abs(e.vx) > 10) return { name: 'walk', count: 2, frame: Math.floor(time * 6.5) % 2 };
  return { name: 'idle', count: 2, frame: Math.floor(time * 2.6) % 2 };
}

/** Called in boss-local coordinates (flips with entity facing, foot origin at 0,0). */
export function drawAtakhanSprite(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): boolean {
  if (!e.dead && e.atakhanFlightPose) {
    const flight = getCachedImage(`${STRIPS}/flight.webp`);
    if (flight) {
      const cell=flight.naturalWidth/3, height=flight.naturalHeight;
      const index=e.atakhanFlightPose==='lift'?0:e.atakhanFlightPose==='glide'?1:2;
      const drawH=e.h*1.68, drawW=drawH*cell/height;
      ctx.save();
      if(e.atakhanFlightPose==='dive') {
        ctx.strokeStyle='rgba(251,113,133,.39)';
        ctx.lineWidth=2;
        for (const x of [-26,0,26]) {ctx.beginPath();ctx.moveTo(x-20,-drawH*.77);ctx.lineTo(x-61,-drawH*1.25);ctx.stroke();}
      }
      ctx.drawImage(flight,index*cell,0,cell,height,-drawW/2,-drawH,drawW,drawH);
      ctx.restore();
      return true;
    }
  }
  const pose = drawingFrame(e, time);
  const chosen = getCachedImage(`${STRIPS}/${pose.name}.webp`);
  const sheet = chosen ?? (e.dead ? null : getCachedImage(`${STRIPS}/idle.webp`));
  if (!sheet) return false;
  const scale = e.h * 1.37 / CELL_H;
  const frame = chosen ? pose.frame : 0;
  ctx.save();
  if (e.bridgeSkirmish && e.onGround && !e.dead) {
    const heat = ctx.createRadialGradient(0, 0, 2, 0, 0, 33);
    heat.addColorStop(0, 'rgba(233,105,43,.45)');
    heat.addColorStop(.55, 'rgba(131,49,37,.31)');
    heat.addColorStop(1, 'rgba(59,24,33,0)');
    ctx.save();
    ctx.scale(1, .21);
    ctx.fillStyle = heat;
    ctx.fillRect(-33, -33, 66, 66);
    ctx.restore();
  }
  if (!e.dead && e.hitFlashTimer > 0 && e.aiState !== 'windup') {
    ctx.filter = 'brightness(1.3)';
  }
  const sx = frame * CELL_W;
  const x = -CELL_W * scale / 2, y = -BASELINE * scale, w = CELL_W * scale;
  if (chosen && pose.name === 'hit') {
    // Keep the smoke baseline while correcting the lower helmet in the hit sheet.
    const seam = 178, headCorrection = 12;
    ctx.drawImage(sheet, sx, 0, CELL_W, seam, x, y - headCorrection * scale, w, (seam + headCorrection) * scale);
    ctx.drawImage(sheet, sx, seam, CELL_W, CELL_H - seam, x, y + seam * scale, w, (CELL_H - seam) * scale);
  } else {
    ctx.drawImage(sheet, sx, 0, CELL_W, CELL_H, x, y, w, CELL_H * scale);
  }
  ctx.restore();
  return true;
}

export function drawAtakhanRetreat(
  ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number, regionWidth: number, cameraX: number, viewWidth: number,
) {
  if (e.retreatTime === undefined) return;
  const elapsed = Math.max(0, time - e.retreatTime);
  if (elapsed >= ATAKHAN_OUTRO_SEC) return;
  const x = e.x + e.w / 2;
  const floor = e.y + e.h;
  const lift = Math.max(0, Math.min(1, (elapsed - ATAKHAN_SPEECH_SEC) / ATAKHAN_LIFT_SEC));

  if (lift < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - lift;
    ctx.translate(x + 13 * lift, floor - 57 * lift);
    ctx.scale(e.facing * (1 - lift * .5), 1 - lift * .55);
    drawAtakhanSprite(ctx, e, time);
    ctx.restore();
  }

  if (elapsed < ATAKHAN_SPEECH_SEC) {
    const w = Math.min(179, Math.max(120, viewWidth - 22));
    const bubbleX = Math.max(cameraX + w / 2 + 8, Math.min(cameraX + viewWidth - w / 2 - 8, x));
    const bubbleY = e.y - 20;
    ctx.save();
    ctx.globalAlpha = Math.min(1, elapsed * 15, (ATAKHAN_SPEECH_SEC - elapsed) * 12);
    ctx.fillStyle = '#211626';
    ctx.strokeStyle = '#c187a9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bubbleX - w / 2, bubbleY - 28, w, 29, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bubbleX - 8, bubbleY);
    ctx.lineTo(bubbleX, bubbleY + 8);
    ctx.lineTo(bubbleX + 7, bubbleY);
    ctx.fill();
    ctx.fillStyle = '#ffe6f1';
    ctx.font = 'italic 600 13px "Beaufort for LoL", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ATAKHAN_LAST_WORDS, bubbleX, bubbleY - 13, w - 14);
    ctx.restore();
    return;
  }

  const fly = Math.max(0, Math.min(1, (elapsed - ATAKHAN_SPEECH_SEC - ATAKHAN_LIFT_SEC * .62)
    / (ATAKHAN_OUTRO_SEC - ATAKHAN_SPEECH_SEC - ATAKHAN_LIFT_SEC * .62)));
  if (lift <= .12) return;
  const endX = Math.max(regionWidth + 84, x + 350);
  const pos = (t: number) => ({
    x: x + 13 + (endX - x) * t ** 1.55,
    y: floor - 101 - 155 * t - 32 * Math.sin(Math.PI * t),
  });
  ctx.save();
  for (let i = 9; i >= 0; i--) {
    const t = Math.max(0, fly - i * .025);
    const p = pos(t);
    const r = 7 + i * 1.8;
    ctx.globalAlpha = Math.min(1, (lift - .1) * 2.8) * (1 - i / 11) * (1 - fly * .48);
    const haze = ctx.createRadialGradient(p.x, p.y, .8, p.x, p.y, r);
    haze.addColorStop(0, i === 0 ? '#ffe2e4' : '#a22f57');
    haze.addColorStop(.30, i === 0 ? '#e75c82' : '#652047');
    haze.addColorStop(1, 'rgba(60, 20, 52, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.restore();
}

export function drawAtakhanTrace(ctx: CanvasRenderingContext2D, at: { x: number; y: number }, time: number) {
  const y = at.y - 18 + Math.sin(time * 3.2) * 2.8;
  ctx.save();
  ctx.translate(at.x, y);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
  glow.addColorStop(0, 'rgba(213,77,134,.55)');
  glow.addColorStop(1, 'rgba(213,77,134,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-32, -32, 64, 64);
  ctx.fillStyle = '#321b31';
  ctx.strokeStyle = '#e7afcb';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, -1);
  ctx.lineTo(0, 10);
  ctx.lineTo(-9, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

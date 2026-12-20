import { getCachedImage } from './imageCache';

const ANCIENT_PEACH = '/assets/terrain/campaign/co-thu-hoa-dao.svg';
const wrap = (v: number, span: number) => ((v % span) + span) % span;

export function drawIoniaVillageLife(
  ctx: CanvasRenderingContext2D, viewW: number, viewH: number, cameraX: number, cameraY: number,
  groundY: number, time: number,
): void {
  const canopy = getCachedImage(ANCIENT_PEACH);
  const horizon = groundY - cameraY * .70 + 37;

  // Giant trees belong to a separate scenery layer, behind the player and every platform.
  if (canopy) {
    ctx.save();
    for (const [worldX, size, alpha, flip] of [[64, 1.08, .62, 0], [1015, 1.18, .52, 1]] as const) {
      const span = 560 * size, height = 490 * size;
      const screenX = worldX - cameraX * .60 - span * .43;
      if (screenX > viewW || screenX + span < 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(screenX + (flip ? span : 0), horizon - height);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(canopy, 0, 0, span, height);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.save();
  const skySpan = viewW + 120, fallSpan = Math.min(viewH + 70, horizon + 65);
  if (fallSpan <= 0) { ctx.restore(); return; }
  for (let i = 0; i < 26; i++) {
    const seed = i * 83.37;
    const y = wrap(i * 27.7 + time * (24 + (i % 5) * 4.4), fallSpan) - 20;
    const x = wrap(seed + time * (15 + i % 4) + Math.sin(time * 1.4 + i) * 16 - cameraX * .76, skySpan) - 48;
    const edgeFade = Math.min(1, (y + 20) / 40, (fallSpan - y - 20) / 55);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * .8 + seed + Math.sin(time + i) * .45);
    ctx.globalAlpha = .62 * Math.max(0, edgeFade);
    ctx.fillStyle = i % 3 ? '#f3bccd' : '#f9e1cf';
    ctx.beginPath();
    ctx.moveTo(3.3, 0);
    ctx.quadraticCurveTo(-5, -5, -3.5, 1);
    ctx.quadraticCurveTo(-1.7, 4.9, 3.3, 0);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 6; i++) {
    const phase = time * (.8 + (i % 3) * .13) + i * 2.73;
    const x = wrap(190 + i * 242 + phase * 17 + Math.sin(phase) * 35 - cameraX * .81, skySpan) - 48;
    const y = Math.min(viewH - 32, horizon) - 72 - (i % 3) * 46 + Math.sin(phase * 1.7) * 17;
    if (y < 12) continue;
    const flap = .18 + .82 * Math.abs(Math.sin(time * 15 + i * 1.73));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(phase) * .33);
    ctx.globalAlpha = .84;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.fillStyle = i % 2 === 0 ? '#ffd5ae' : '#dbc6ed';
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(9, -12, 13, 1, 2, 3);
      ctx.bezierCurveTo(9, 8, 5, 11, 0, 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#785165';
    ctx.fillRect(-.65, -2, 1.3, 6);
    ctx.restore();
  }
  ctx.restore();
}

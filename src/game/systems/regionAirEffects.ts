import { ambientEnvelope, ambientNoise, sampleAmbientBurst } from './ambientVariation';

const SHURIMA_BURST = {
  seed: 43, slotSeconds: 9, minStart: 1.25, maxStart: 4.90,
  minDuration: 1.20, maxDuration: 3.45, skipChance: .12,
};

export function sampleShurimaGust(time: number) {
  const burst = sampleAmbientBurst(time, SHURIMA_BURST);
  if (!burst) return null;
  const strength = .30 + burst.strength * .70;
  return {
    elapsed: burst.elapsed,
    opacity: strength * burst.envelope,
    count: 6 + Math.round(27 * strength),
    speed: 125 + ambientNoise(burst.seed + 5) * 215,
    seed: burst.seed,
  };
}

interface AirView {
  width: number;
  height: number;
  cameraX: number;
  groundScreenY: number;
  time: number;
}

export function drawShurimaSandGust(ctx: CanvasRenderingContext2D, view: AirView) {
  const { width, height, cameraX, groundScreenY, time } = view;
  const gust = sampleShurimaGust(time);
  if (!gust) return;
  const low = Math.min(height - 12, groundScreenY - 18);
  const high = Math.max(height * .38, low - 170);
  if (high >= low) return;
  const span = width + 220;
  ctx.save();
  const lead = width * .52 + Math.sin(gust.elapsed * .9 + gust.seed) * width * .15;
  const dust = ctx.createLinearGradient(0, 0, width, 0);
  dust.addColorStop(0, 'rgba(230,191,125,0)');
  dust.addColorStop(.36, `rgba(230,191,125,${gust.opacity * .085})`);
  dust.addColorStop(.73, `rgba(230,191,125,${gust.opacity * .055})`);
  dust.addColorStop(1, 'rgba(230,191,125,0)');
  ctx.fillStyle = dust;
  ctx.beginPath();
  ctx.moveTo(0, low - 27);
  ctx.quadraticCurveTo(lead, high - 28, width, low - 50);
  ctx.lineTo(width, low - 20);
  ctx.quadraticCurveTo(lead, high + 27, 0, low);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < gust.count; i++) {
    const seed = gust.seed + i * 61;
    const stream = ambientNoise(seed);
    const speed = gust.speed * (.64 + ambientNoise(seed + 1) * .58);
    const offset = ambientNoise(seed + 2) * span + gust.elapsed * speed - cameraX * .43;
    const x = ((offset % span) + span) % span - 90;
    const y = high + stream * (low - high) + Math.sin(gust.elapsed * 2.7 + i) * 7;
    const length = 6 + ambientNoise(seed + 3) * 34;
    ctx.globalAlpha = gust.opacity * (.15 + ambientNoise(seed + 4) * .35);
    ctx.strokeStyle = i % 4 === 0 ? '#f2d3a4' : '#d6ab77';
    ctx.lineWidth = i % 5 === 0 ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(x - length, y + 2);
    ctx.quadraticCurveTo(x - length * .5, y - 1, x, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawNoxusLavaSparks(ctx: CanvasRenderingContext2D, view: AirView) {
  const { width, height, cameraX, groundScreenY, time } = view;
  const floor = Math.min(groundScreenY - 48, height - 40);
  if (floor < height * .31) return;
  ctx.save();
  for (let vent = 0; vent < 4; vent++) {
    const vx = 275 + vent * 555 - cameraX * .68;
    const vy = floor - 25 - (vent % 3) * 38;
    if (vx < -125 || vx > width + 125) continue;
    const glow = ctx.createRadialGradient(vx, vy, 2, vx, vy, 48);
    glow.addColorStop(0, `rgba(210,87,38,${.19 + Math.sin(time * 1.7 + vent) * .07})`);
    glow.addColorStop(1, 'rgba(210,87,38,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(vx - 48, vy - 48, 96, 96);
    for (let i = 0; i < 12; i++) {
      const seed = 31 + vent * 80 + i * 17;
      const t = (time * (.57 + ambientNoise(seed) * .34) + ambientNoise(seed + 1)) % 1;
      const spread = (ambientNoise(seed + 2) - .5) * 157;
      const rise = 30 + ambientNoise(seed + 3) * 88;
      const x = vx + spread * t + t * 20;
      const y = vy - 4 * rise * t * (1 - t);
      const size = 1 + ambientNoise(seed + 4) * 2;
      ctx.globalAlpha = ambientEnvelope(t) * .66;
      ctx.strokeStyle = i % 4 === 0 ? '#ffd58b' : '#f2a061';
      ctx.lineWidth = size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (spread + 20) * .045, y + (1 - 2 * t) * rise * .12);
      ctx.stroke();
      ctx.fillStyle = '#ffe0a0';
      ctx.fillRect(x - .6, y - .6, 1.2, 1.2);
    }
  }
  ctx.restore();
}

import type { Platform } from '../types';

type BridgeBody = { x: number; y: number; w: number; h: number; onGround: boolean };
const MAX_DIP = 14;
const STEP = 28;

export interface WindBridge {
  deck: Platform;
  positions: Float32Array;
  velocities: Float32Array;
  step: number;
  restDip?: number;
}

export function createWindBridge(deck: Platform, restDip = 0): WindBridge {
  const segments = Math.ceil(deck.w / STEP);
  return {
    deck,
    positions: new Float32Array(segments + 1),
    velocities: new Float32Array(segments + 1),
    step: deck.w / segments,
    restDip,
  };
}

function bodyOnDeck(deck: Platform, body: BridgeBody): boolean {
  const x = body.x + body.w / 2;
  return body.onGround && Math.abs(body.y + body.h - deck.y) < 2
    && x > deck.x + 16 && x < deck.x + deck.w - 16;
}

export interface BridgeLoad {
  body: BridgeBody;
  landingSpeed?: number;
  weightScale?: number;
}

export function updateWindBridgeLoads(
  bridge: WindBridge, loads: readonly BridgeLoad[], dt: number,
): void {
  if (dt <= 0) return;
  const { deck, positions, velocities, step } = bridge;
  const activeLoads: Array<{ center: number; weightScale: number; impulse: number }> = [];
  for (const load of loads) {
    if (!bodyOnDeck(deck, load.body)) continue;
    const speed = load.landingSpeed ?? 0;
    const scale = load.weightScale ?? 1;
    // The input is fall speed from before physics clamps it to zero on landing.
    const impulse = speed > 40 ? (30 + Math.min(920, speed) * 0.14) * scale : 0;
    activeLoads.push({
      center: load.body.x + load.body.w / 2,
      weightScale: scale,
      impulse,
    });
  }
  const substeps = Math.ceil(Math.min(dt, 0.1) / (1 / 120));
  const subDt = Math.min(dt, 0.1) / substeps;
  for (let i = 1; i < positions.length - 1; i++) {
    const along = i * step;
    const anchorFade = Math.max(0, Math.min(1, (along - 16) / 105, (deck.w - along - 16) / 105));
    let totalWeight = 0;
    let totalImpulse = 0;
    if (anchorFade > 0) {
      for (const load of activeLoads) {
        const distance = (deck.x + along - load.center) / 84;
        const influence = anchorFade * Math.exp(-distance * distance);
        totalWeight += influence * load.weightScale;
        totalImpulse += influence * load.impulse;
      }
    }
    let pos = positions[i];
    let speed = velocities[i] + totalImpulse;
    for (let frame = 0; frame < substeps; frame++) {
      speed += ((3.8 * totalWeight - pos) * 154 - speed * 8.8) * subDt;
      pos += speed * subDt;
      if (pos > MAX_DIP) { pos = MAX_DIP; speed = Math.min(speed, 0); }
      if (pos < -2.5) { pos = -2.5; speed = Math.max(speed, 0); }
    }
    positions[i] = pos;
    velocities[i] = speed;
  }
}

export function updateWindBridge(
  bridge: WindBridge, body: BridgeBody, dt: number, landingSpeed: number,
): void {
  updateWindBridgeLoads(bridge, [{ body, landingSpeed, weightScale: 1 }], dt);
}

export function windBridgeDip(bridge: WindBridge, x: number): number {
  const index = (x - bridge.deck.x) / bridge.step;
  if (index <= 0 || index >= bridge.positions.length - 1) return 0;
  const left = Math.floor(index);
  return bridge.positions[left] + (bridge.positions[left + 1] - bridge.positions[left]) * (index - left);
}

export function windBridgeSurfaceDip(bridge: WindBridge, x: number): number {
  const t = (x - bridge.deck.x) / bridge.deck.w;
  if (t <= 0 || t >= 1) return 0;
  return (bridge.restDip ?? 0) * Math.sin(Math.PI * t) ** 1.2 + windBridgeDip(bridge, x);
}

export function windBridgeBodyOffset(bridge: WindBridge, body: BridgeBody): number {
  return bodyOnDeck(bridge.deck, body) ? windBridgeSurfaceDip(bridge, body.x + body.w / 2) : 0;
}

/** Project a logical near-deck effect anchor into the visual bridge surface.
 * Body-attached effects should prefer windBridgeBodyOffset when available. */
export function windBridgeEffectOffset(bridge:WindBridge,x:number,y:number):number {
  return x>=bridge.deck.x&&x<=bridge.deck.x+bridge.deck.w&&y>=bridge.deck.y-160&&y<=bridge.deck.y+8
    ? windBridgeSurfaceDip(bridge,x) : 0;
}

export function drawWindBridgeDeck(
  ctx: CanvasRenderingContext2D, bridge: WindBridge, cameraX: number, viewWidth: number,
): void {
  const { deck } = bridge;
  const { x, y, w, h } = deck;
  const dx = 28;
  const first = Math.max(x, x + Math.floor((cameraX - 35 - x) / dx) * dx);
  const last = Math.min(x + w, cameraX + viewWidth + 36);
  if (first >= last) return;
  const height = (at: number) => y + windBridgeSurfaceDip(bridge, at);
  const cables = (offset: number, stroke: string, thickness: number) => {
    ctx.beginPath();
    ctx.moveTo(first, height(first) - offset);
    for (let at = first + dx; at < last; at += dx) ctx.lineTo(at, height(at) - offset);
    ctx.lineTo(last, height(last) - offset);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = thickness;
    ctx.stroke();
  };
  ctx.save();
  // Secondary cable hangs slightly lower between rail posts, without moving the deck.
  ctx.beginPath();
  ctx.moveTo(first, height(first) - 38);
  for (let at = first; at < last; at += dx) {
    const end = Math.min(last, at + dx);
    const phase = (end - x - 12) / 112;
    const ropeSag = Math.sin(Math.PI * (phase - Math.floor(phase))) ** 2 * 5;
    ctx.lineTo(end, height(end) - 39 + ropeSag);
  }
  ctx.strokeStyle = '#735340';
  ctx.lineWidth = 3;
  ctx.stroke();
  cables(42, '#45372e', 4);
  cables(40, '#b9a078', 1.6);
  cables(22, '#927854', 1.7);
  // Posts and lashings move with the same deck so there are no floating joints.
  for (let at = x + 12; at < x + w; at += 112) {
    if (at < first - 10 || at > last + 10) continue;
    const top = height(at);
    ctx.fillStyle = '#423235';
    ctx.fillRect(at - 5, top - 52, 10, h + 65);
    ctx.fillStyle = '#8a5b48';
    ctx.fillRect(at - 3, top - 51, 4, h + 60);
    ctx.strokeStyle = '#c3a880';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (const tie of [40, 37, 23]) {
      ctx.moveTo(at - 7, top - tie);
      ctx.lineTo(at + 6, top - tie + 3);
    }
    ctx.stroke();
  }
  const colors = ['#794e37', '#82563c', '#71503b', '#8a5e42', '#79523e'];
  for (let at = first; at < last; at += dx) {
    const end = Math.min(at + dx, x + w);
    const left = height(at), right = height(end);
    ctx.beginPath();
    ctx.moveTo(at, left);
    ctx.lineTo(end + 0.2, right);
    ctx.lineTo(end + 0.2, right + h);
    ctx.lineTo(at, left + h);
    ctx.closePath();
    const board = Math.round((at - x) / dx);
    ctx.fillStyle = colors[board % colors.length];
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(at + 2, left + 4);
    ctx.quadraticCurveTo((at + end) / 2, (left + right) / 2 + 8 + (board % 3), end - 2, right + 5);
    ctx.strokeStyle = 'rgba(226,176,106,.31)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(at + 0.6, left + 3);
    ctx.lineTo(at + 0.6, left + h - 2);
    ctx.moveTo(at + 6, left + 10);
    ctx.lineTo(end - 3, right + 10);
    ctx.strokeStyle = '#52392e';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  cables(-1, '#bd9766', 2);
  cables(-(h - 2), '#3f2b25', 3);
  // End anchors sit on the rocky banks, not on the spring-loaded boards.
  for (const [end, outward] of [[x, -1], [x + w, 1]] as const) {
    if (end < cameraX - 110 || end > cameraX + viewWidth + 110) continue;
    ctx.save();
    ctx.translate(end, y);
    ctx.scale(outward, 1);
    ctx.beginPath();
    ctx.moveTo(-11, -42);
    ctx.quadraticCurveTo(13, -50, 35, -23);
    ctx.lineTo(64, 1);
    ctx.strokeStyle = '#4c3735'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#c2a17c'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#54605b';
    ctx.beginPath();
    ctx.moveTo(-16, 9); ctx.lineTo(-11, -9); ctx.lineTo(16, -12);
    ctx.lineTo(38, -5); ctx.lineTo(44, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#473333';
    ctx.beginPath();
    ctx.moveTo(-8, 4); ctx.lineTo(-7, -72); ctx.lineTo(2, -85);
    ctx.lineTo(13, -79); ctx.lineTo(15, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9b6e53';
    ctx.fillRect(-4, -72, 6, 72);
    ctx.strokeStyle = '#d2aa79'; ctx.lineWidth = 2.5;
    for (const tie of [-47, -42, -37]) {
      ctx.beginPath();
      ctx.moveTo(-10, tie); ctx.lineTo(16, tie + 3); ctx.stroke();
    }
    ctx.fillStyle = '#a94345';
    ctx.beginPath(); ctx.moveTo(7, -66); ctx.quadraticCurveTo(22, -67, 31, -59);
    ctx.lineTo(24, -44); ctx.quadraticCurveTo(16, -51, 9, -51);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

import { IRELIA_BLADE_AXES, type ireliaBladePoses } from './ireliaBlades';

export interface IreliaQVisual {
  startedAt: number;
  fromX: number;
  toX: number;
  floor: number;
  direction: 1 | -1;
  landingFacing?: 1 | -1;
  impact?: { x: number; y: number };
  chained?: boolean;
}

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
// Spend less displacement in the first few frames without adding a wind-up.
const rushEase = (t: number) => smooth(clamp(t) ** 1.36);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function beginIreliaQVisual(startedAt: number, fromX: number, toX: number, floor: number,
  facing: 1 | -1, impact?: IreliaQVisual['impact'], landingFacing?: 1 | -1, chained = false): IreliaQVisual {
  return { startedAt, fromX, toX, floor, impact, landingFacing, ...(chained ? {chained} : {}), direction: toX === fromX ? facing : toX > fromX ? 1 : -1 };
}

export function ireliaQTravelTime(q: IreliaQVisual): number {
  return Math.min(.210, .105 + Math.abs(q.toX - q.fromX) / 2450) * 1.10;
}

export function sampleIreliaQVisual(q: IreliaQVisual, time: number) {
  const age = time - q.startedAt;
  const travel = ireliaQTravelTime(q);
  const recovery = .125;
  if (age < 0 || age >= travel + recovery) return undefined;
  const progress = clamp(age / travel);
  const ease = q.chained ? (t: number) => 1 - (1 - clamp(t)) ** 1.2 : rushEase;
  const eased = ease(progress);
  const release = clamp((age - travel) / recovery);
  const settle = 1 - smooth(release);
  const lean = (q.chained ? .64 + .36 * smooth(clamp(age / .06)) : smooth(clamp(age / .083))) * settle;
  const bladeLead = (q.chained ? .72 + .28 * smooth(clamp(age / .05)) : smooth(clamp(age / .064))) * settle;
  return {
    progress,
    x: mix(q.fromX, q.toX, eased),
    offsetX: eased === 1 ? 0 : (q.fromX - q.toX) * (1 - eased),
    lean,
    bladeLead,
    direction: q.direction,
    facing: progress >= 1 ? q.landingFacing ?? q.direction : q.direction,
    tailX: mix(q.fromX, q.toX, ease((age - .047) / travel)),
    impactAlpha: age >= travel && q.impact ? (1 - release) ** 2 : 0,
    recovery: release,
  };
}

export type IreliaQPose = NonNullable<ReturnType<typeof sampleIreliaQVisual>>;

export function ireliaQBladeFormation(normal: ReturnType<typeof ireliaBladePoses>, lean: number) {
  return normal.map((blade, i) => {
    const target = -IRELIA_BLADE_AXES[i] + (i - 1.5) * .085;
    const delta = Math.atan2(Math.sin(target - blade.turn), Math.cos(target - blade.turn));
    return {
      ...blade,
      x: mix(blade.x, [.82, 1.01, 1.09, .89][i], lean),
      y: mix(blade.y, [-.68, -.56, -.46, -.34][i], lean),
      turn: blade.turn + delta * lean,
      scale: mix(blade.scale, .9, lean),
      front: lean > .55 ? i > 0 : blade.front,
    };
  });
}

export function sampleIreliaQPetals(q: IreliaQVisual, time: number, size: number) {
  const age = time - q.startedAt;
  const travel = ireliaQTravelTime(q);
  const petals: { x: number; y: number; angle: number; size: number; alpha: number; tint: number }[] = [];
  if (age <= 0 || age >= travel + .45) return petals;
  for (let i = 0; i < 8; i++) {
    const birth = travel * (i + .45) / 9;
    const elapsed = age - birth;
    if (elapsed <= 0 || elapsed >= .43) continue;
    const spawnX = mix(q.fromX, q.toX, rushEase(birth / travel));
    const sway = Math.sin(i * 2.1 + elapsed * 9) - Math.sin(i * 2.1);
    const y = q.floor - size * (.39 + (i % 4) * .085) + elapsed * (26 + i * 2.4) + elapsed ** 2 * 105;
    if (y >= q.floor - 1) continue;
    petals.push({
      x: spawnX - q.direction * (13 + i % 3 * 6 + elapsed * (38 + i * 3) + sway * 5),
      y, angle: q.direction * (i * .94 + elapsed * (3 + i % 4)),
      size: size * (.040 + (i % 4) * .010),
      alpha: clamp(elapsed / .035) * (1 - elapsed / .43) ** 1.35,
      tint: i % 3,
    });
  }
  return petals;
}

export function drawIreliaQPetals(ctx: CanvasRenderingContext2D, q: IreliaQVisual, time: number, size: number, project?: (x:number,y:number)=>number) {
  for (const petal of sampleIreliaQPetals(q, time, size)) {
    ctx.save();
    ctx.translate(petal.x, petal.y + (project?.(petal.x, q.floor) ?? 0));
    ctx.rotate(petal.angle);
    ctx.scale(petal.size, petal.size);
    ctx.globalAlpha *= petal.alpha;
    ctx.fillStyle = ['#ffdbe5', '#ff9fbe', '#f376a5'][petal.tint];
    ctx.beginPath();
    ctx.moveTo(-1.05, .04);
    ctx.bezierCurveTo(-.30, -.64, .33, -.76, .91, -.45);
    ctx.quadraticCurveTo(.85, -.15, .69, -.12);
    ctx.quadraticCurveTo(.94, -.15, 1.04, .07);
    ctx.bezierCurveTo(.78, .69, -.40, .43, -1.05, .04);
    ctx.fill();
    ctx.restore();
  }
}

export function drawIreliaQVisual(ctx: CanvasRenderingContext2D, q: IreliaQVisual, pose: IreliaQPose, size: number) {
  const wake = smooth(clamp(pose.progress / .34));
  if (pose.lean * wake > .03) {
    const y = q.floor - size * .47;
    const length = Math.abs(pose.x - pose.tailX);
    const lead = size * .99 * pose.lean;
    const tail = -Math.min(size * 1.6, length + size * .22);
    ctx.save();
    ctx.translate(pose.x, y);
    ctx.scale(pose.direction, 1);
    ctx.globalAlpha *= pose.lean * wake * .92;
    const glow = ctx.createLinearGradient(tail, 0, lead, 0);
    glow.addColorStop(0, 'rgba(243,118,158,0)');
    glow.addColorStop(.48, 'rgba(255,152,184,.38)');
    glow.addColorStop(.86, 'rgba(255,220,222,.78)');
    glow.addColorStop(1, 'rgba(255,251,235,.99)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(tail, -size * .04);
    ctx.bezierCurveTo(-size * .67, -size * .19, size * .53, -size * .155, lead, 0);
    ctx.bezierCurveTo(size * .58, size * .095, -size * .6, size * .12, tail, -size * .04);
    ctx.fill();
    ctx.strokeStyle = glow;
    ctx.lineWidth = 1.65;
    for (const shift of [-.12, .11]) {
      ctx.beginPath(); ctx.moveTo(tail * .90, size * shift * 1.54);
      ctx.quadraticCurveTo(lead * .21, size * shift, lead, 0); ctx.stroke();
    }
    ctx.restore();
  }

  if (q.impact && pose.impactAlpha > .015) {
    ctx.save();
    ctx.translate(q.impact.x + q.direction * pose.recovery * 9, q.impact.y);
    ctx.scale(q.direction, 1);
    ctx.rotate(-.36);
    ctx.globalAlpha *= pose.impactAlpha;
    ctx.scale(1 + pose.recovery * .35, 1 + pose.recovery * .35);
    // Short asymmetric crescent: a bright cutting edge and a pale rose wake.
    const cut = ctx.createLinearGradient(-30, 23, 29, -23);
    cut.addColorStop(0, 'rgba(255,143,179,.05)');
    cut.addColorStop(.50, '#ffadca');
    cut.addColorStop(.78, '#fff5ec');
    cut.addColorStop(1, '#fffce8');
    ctx.fillStyle = cut;
    ctx.beginPath();
    ctx.moveTo(-30, 19);
    ctx.bezierCurveTo(-7, 13, 14, -9, 28, -27);
    ctx.bezierCurveTo(19, -1, -5, 22, -30, 19);
    ctx.fill();
    ctx.strokeStyle = '#fff9eb';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-16, 16);
    ctx.quadraticCurveTo(10, 2, 26, -24); ctx.stroke();
    ctx.strokeStyle = '#ffd0db';
    for (const [x, y, dx, dy] of [[15,-13,8,-8],[7,10,12,-4],[-10,14,-8,5],[-18,2,-8,-4]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * pose.recovery, y + dy * pose.recovery);
      ctx.lineTo(x + dx * (1 + pose.recovery), y + dy * (1 + pose.recovery)); ctx.stroke();
    }
    ctx.restore();
  }
}

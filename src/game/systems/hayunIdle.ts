// Reuse Hayun's original artwork. Six keyed idle poses, with a smooth
// vertical deformation that anchors his shoes and moves the upper body.
export const HAYUN_IDLE_FPS = 6.5;
export const HAYUN_IDLE_FRAMES = 6;
export function hayunIdlePose(time: number) {
  const frame = Math.floor(Math.max(0, Number.isFinite(time) ? time : 0) * HAYUN_IDLE_FPS) % HAYUN_IDLE_FRAMES;
  const phase = frame / HAYUN_IDLE_FRAMES * Math.PI * 2;
  return { frame, breath: 1.15 * (1 - Math.cos(phase)), sway: 1.2 * Math.sin(phase), lamp: .10 + .04 * Math.sin(phase + .6) };
}
export function sampleHayunIdleBands(width: number, height: number, sourceHeight: number, time: number) {
  const pose = hayunIdlePose(time);
  const top = (sourceY: number) => {
    const t = 1 - sourceY / sourceHeight;
    // Below the knees leave the shoes and ground contact entirely fixed.
    return Math.pow(Math.max(0, (t - .15) / .85), 1.5);
  };
  const bands = [];
  for (let sy = 0; sy < sourceHeight;) {
    const end = Math.min(sourceHeight, sy + Math.ceil(sourceHeight / 20));
    const a = top(sy), b = top(end);
    const y = -height + sy / sourceHeight * height - a * pose.breath;
    const bottom = -height + end / sourceHeight * height - b * pose.breath;
    const dx = (a + b) * .5 * pose.sway;
    bands.push({sy, sh:end-sy, x:-width/2+dx,y,w:width,h:bottom-y});
    sy=end;
  }
  return bands;
}
export function drawHayunIdle(ctx: CanvasRenderingContext2D, image: HTMLImageElement, height: number, time: number) {
  const sourceWidth=image.naturalWidth, sourceHeight=image.naturalHeight;
  if (!(sourceWidth > 0 && sourceHeight > 0)) return;
  const width=sourceWidth/sourceHeight*height;
  for(const band of sampleHayunIdleBands(width,height,sourceHeight,time)){
    ctx.drawImage(image,0,band.sy,sourceWidth,band.sh,band.x,band.y,band.w,band.h);
  }
  // A restrained jade shimmer only inside the existing lantern.
  const pose=hayunIdlePose(time),x=-width/2+width*.172+pose.sway*.25,y=-height+height*.552-pose.breath*.25,r=height*.042;
  ctx.save();
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,`rgba(167,255,212,${pose.lamp})`);
  glow.addColorStop(1,'rgba(167,255,212,0)');
  ctx.fillStyle=glow;
  ctx.fillRect(x-r,y-r,r*2,r*2);
  ctx.restore();
}

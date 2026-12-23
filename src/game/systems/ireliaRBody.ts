import { IRELIA_R_PLAYER_WINDUP } from './ireliaRVisual';
import { drawIreliaBodyFrame, type IreliaBodyFrameIndex } from './ireliaBasicSheets';
import { drawIreliaSprite } from './ireliaSprites';

const smooth = (t: number) => {
  const p = Math.max(0, Math.min(1, t));
  return p * p * (3 - 2 * p);
};

export function ireliaRBodyPose(elapsed: number, duration: number) {
  // Enemy AI holds its readable windup longer than the player's cast.
  const snapAt = duration > .51 ? .34 : IRELIA_R_PLAYER_WINDUP;
  if (elapsed < snapAt) {
    const load = smooth(elapsed / snapAt);
    return { launched: false, shear: .22 * load, frame: 0 as IreliaBodyFrameIndex };
  }
  const recovery = Math.max(0, Math.min(1, (elapsed - snapAt) / Math.max(.01, duration - snapAt)));
  return {
    launched: true, shear: -.105 * (1 - smooth(recovery)),
    // The outstretched palm is held just after launch, then the caster settles.
    frame: (recovery < .36 ? 3 : recovery < .70 ? 6 : 7) as IreliaBodyFrameIndex,
  };
}

export function drawIreliaRBody(ctx: CanvasRenderingContext2D, size: number, elapsed: number, duration: number): boolean {
  const { launched, shear, frame } = ireliaRBodyPose(elapsed, duration);
  ctx.save();
  // The world renderer has already mirrored facing and translated to the feet.
  ctx.transform(1, 0, shear, 1, 0, 0);
  const drawn = drawIreliaBodyFrame(ctx, size, launched ? 'down' : 'up', frame)
    || drawIreliaSprite(ctx, 'cast', size, elapsed);
  ctx.restore();
  return drawn;
}

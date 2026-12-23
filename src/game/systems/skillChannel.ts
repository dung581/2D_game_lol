import { IRELIA_BOT_W_CHANNEL_SECONDS } from '../champions/ireliaWBalance';
import { YONE_MOVES } from '../yone';
import type { GameEngineContext } from './context';
import type { EnemyEntity } from '../types';

export const CHANNELING_ICON = '/assets/status/channeling.png';
export type SkillChannel = { skill: 'W Irelia' | 'R Yone' | 'R Shen'; remaining: number };

function channel(skill: SkillChannel['skill'], remaining: number): SkillChannel | undefined {
  return remaining > 1e-8 ? { skill, remaining } : undefined;
}

/** A dedicated charge only, not every attack's animation startup or a passive/tether. */
export function playerSkillChannel(ctx: GameEngineContext): SkillChannel | undefined {
  if (ctx.player.hp <= 0 || ctx.duelKnockup > 0 || ctx.duelStunnedUntilLanding ||
      (ctx.duelStunTimer ?? 0) > 0 || (ctx.duelRoot ?? 0) > 0) return undefined;
  const champion = ctx.getChampion();
  const v = ctx.allyChampion;
  if (champion === 'irelia' && v?.actionKind === 'w' && v.ireliaWHold !== undefined && !v.ireliaWReleased) {
    return channel('W Irelia', v.actionTimer);
  }
  if (champion === 'shen' && v?.shenR) return channel('R Shen',v.shenR.until - ctx.time);
  const action = ctx.yone?.action;
  if (champion === 'yone' && action?.kind === 'r') return channel('R Yone', YONE_MOVES.r.strike.at - action.elapsed);
}

export function enemySkillChannel(enemy: EnemyEntity): SkillChannel | undefined {
  const bot = enemy.bot;
  if (!bot || enemy.dead || enemy.hp <= 0 || enemy.airborneTimer > 0 || enemy.stunnedUntilLanding || (enemy.stunTimer ?? 0) > 0) return undefined;
  if (bot.champion === 'irelia' && (enemy.suspendedTimer ?? 0) <= 0) {
    const ionian = bot.ionian;
    if (ionian?.cast?.move === 'w' && !ionian.cast.spent && ionian.visual.ireliaWHold !== undefined) {
      return channel('W Irelia', Math.max(IRELIA_BOT_W_CHANNEL_SECONDS,ionian.visual.actionDuration - .20) - ionian.visual.ireliaWHold);
    }
  }
  if (bot.champion === 'shen' && bot.ionian?.visual.shenRBot) return channel('R Shen',bot.ionian.visual.actionTimer);
  if (bot.champion === 'yone' && bot.action?.move === 'r') {
    return channel('R Yone', bot.action.spec.at - bot.action.elapsed);
  }
}

/** World-space anchor follows the visible model, above its hitbox/HP label. */
export function skillChannelAnchor(entity: { x: number; y: number; w: number; h: number }, surfaceOffset = 0) {
  return { x: entity.x + entity.w / 2, y: Math.min(entity.y - 39, entity.y + entity.h - 106) + surfaceOffset };
}

export function drawSkillChannelBadge(
  ctx: CanvasRenderingContext2D, entity: {x: number; y: number; w: number; h: number},
  status: SkillChannel | undefined, surfaceOffset = 0, icon?: CanvasImageSource | null,
): void {
  if (!status) return;
  const { x, y } = skillChannelAnchor(entity, surfaceOffset);
  const label = 'Đang vận';
  ctx.save();
  ctx.font = '700 11px "Beaufort for LoL", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const iconSize = 13;
  const gap = icon ? 4 : 0;
  const contentWidth = ctx.measureText(label).width + (icon ? iconSize + gap : 0);
  const left = x - contentWidth / 2;
  if (icon) ctx.drawImage(icon, left, y - 7, iconSize, iconSize);
  ctx.fillStyle = '#a9fff6';
  ctx.fillText(label, left + (icon ? iconSize + gap : 0), y);
  ctx.restore();
}

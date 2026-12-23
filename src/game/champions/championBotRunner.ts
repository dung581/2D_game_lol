import {botMoveSpeed,botJumpSpeedScale,botSkillCooldownScale,tickBotManaGear} from '../systems/devBotGear';
import { limitSkillTravelX, safeSkillDestination } from '../systems/skillTerrain';
import { yasuoUltShield,YASUO_R_SHIELD_AFTER } from '../systems/yasuoFlow';
import { isForestYone } from '../systems/yoneForestEncounter';
import { GRAVITY } from '../systems/physics';
import { inferYasuoNeuralSpacing } from './yasuoNeuralSpacing';
import { botWindWallBounds, predictBotWindWall } from './yasuoBotWindWall';
import { addYoneWHitEffect, preloadYoneWHitEffect } from './yoneWHitEffect';
import { BOT_DODGE_COOLDOWN, BOT_DODGE_JUMP_SPEED, shouldDodgeLine, shouldDodgeTornado, shouldSpaceReadyTornado, tornadoEscapeDashDirection } from './botDodge';
import { updateIonianBot } from './ionianBot';
import { isPlayableIonianAlly } from './ioniaAlliesCombat';
import { soundFX } from '../audio';
import { yoneRReachesBody, tornadoTouchesBody } from '../systems/attackGeometry';
import { ireliaECutHits } from '../systems/ireliaE';
import { BASELINE_YASUO_BOT_POLICY, BASELINE_YONE_BOT_POLICY, BOT_MOVES, BotMoveId, ChampionBotState, chooseBotMove, isBotEQ } from '../championBot';
import { CRITICAL_DAMAGE_MULTIPLIER, getChampionCritChance, damageDevBotPlayer, knockupDuelPlayer, spawnBurst, spawnFloatingText, tickChampionShield } from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { canStepInDirection, getWalkableSpanAt } from '../systems/terrainAwareness';
import type { EnemyEntity } from '../types';
import {
  ENEMY_TEMPLATES,
  PORO_POTION_BASE_HEAL_PERCENT,
  Q3_MIN_COOLDOWN,
  REGIONS,
  SWEEPING_BLADE,
  YASUO_TORNADO,
  YASUO_TORNADO_RECOVERY,
  getChampionAttackSpeedScale,
  getChampionBasicAttackTime,
  getChampionQCooldown,
} from '../worldData';
import {
  YONE_COOLDOWNS,
  YONE_E_UNTARGETABLE_SECONDS,
  YONE_EXECUTE_HP_RATIO,
  YONE_E_ECHO_RATIO,
  isYonePlayerUntargetable,
  YONE_MOVES,
  YONE_Q3_RECOVERY,
  YONE_RECALL_WINDUP,
  YONE_SPIRIT_DURATION,
  crossesYoneRGust,
  getYoneRecallDuration,
  sampleYoneRecall,
} from '../yone';

const DEV_BOT_POTION_HEALTH_RATIO = 0.80;

export function updateChampionBot(ctx: GameEngineContext, e: EnemyEntity, bot: ChampionBotState, dt: number, followingPlatformRoute = false): boolean {
  for (const slot of Object.keys(bot.cooldowns) as Array<keyof ChampionBotState['cooldowns']>) {
    bot.cooldowns[slot] = Math.max(0, bot.cooldowns[slot] - (slot==='basic'?dt:dt/botSkillCooldownScale(e)));
  }
  bot.qTimer = Math.max(0, bot.qTimer - dt);
  bot.q3Recovery = Math.max(0, bot.q3Recovery - dt);
  bot.q3ReadyFadeTimer = Math.max(0, bot.q3ReadyFadeTimer - dt);
  if (bot.qTimer === 0) {
    if (bot.qStacks >= 2) bot.q3ReadyFadeTimer = 0.24;
    bot.qStacks = 0;
  }
  bot.thinkDelay = Math.max(0, bot.thinkDelay - dt);
  bot.jumpCooldown = Math.max(0, bot.jumpCooldown - dt);
  bot.hpPotionCooldown = Math.max(0, bot.hpPotionCooldown - dt);
  if (bot.hpPotionRegenTimer > 0) {
    const regenDt = Math.min(dt, bot.hpPotionRegenTimer);
    bot.hpPotionRegenTimer = Math.max(0, bot.hpPotionRegenTimer - regenDt);
    bot.hpPotionRegenTickTimer += regenDt;
    while (bot.hpPotionRegenTickTimer >= 1 - 1e-6) {
      bot.hpPotionRegenTickTimer -= 1;
      const heal = e.maxHp * (PORO_POTION_BASE_HEAL_PERCENT / 100 / 6);
      e.hp = Math.min(e.maxHp, e.hp + heal);
      spawnFloatingText(ctx, e.x + e.w / 2, e.y - 12, `+${Math.round(heal)} HP`, '#4ade80', 0.78);
    }
    if (bot.hpPotionRegenTimer === 0) {
      bot.hpPotionRegenMaxDuration = 0;
      bot.hpPotionRegenTickTimer = 0;
    }
  }

  if (ctx.dev.isDevMode && ctx.dev.enemyAiActive && !ctx.dev.panelOpen && bot.hpPotions > 0 &&
    bot.hpPotionCooldown <= 0 && bot.hpPotionRegenTimer <= 0 && e.hp < e.maxHp * DEV_BOT_POTION_HEALTH_RATIO) {
    bot.hpPotions -= 1;
    bot.hpPotionCooldown = 1;
    bot.hpPotionRegenTimer = 6;
    bot.hpPotionRegenMaxDuration = 6;
    soundFX.playPotion();
    spawnFloatingText(ctx, e.x + e.w / 2, e.y - 24, 'BÌNH MÁU PORO · 6s', '#4ade80', 0.78);
    spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, '#4ade80', 10, 100);
  }

  const mana=tickBotManaGear(e,dt,ctx.dev.isDevMode&&ctx.dev.enemyAiActive&&!ctx.dev.panelOpen);
  if(mana.used){soundFX.playPotion();spawnFloatingText(ctx,e.x+e.w/2,e.y-24,'BÌNH MP · 6s','#38bdf8',.78);}
  if(mana.restored>0){ctx.hudVitalDirty=true;spawnFloatingText(ctx,e.x+e.w/2,e.y-12,`+${Math.round(mana.restored)} MP`,'#38bdf8',.78);}
  bot.targetLock = Math.max(0, bot.targetLock - dt);
  const previousShield = bot.shield;
  const previousShieldTimer = bot.shieldTimer;
  Object.assign(bot, tickChampionShield(bot.shield, bot.shieldTimer, bot.passiveCd, dt,
    0));
  if (bot.yoneWShieldRemaining) bot.yoneWShieldRemaining = bot.shield > 0
    ? Math.min(bot.shieldTimer, Math.max(0, bot.yoneWShieldRemaining - dt)) : 0;
  if (previousShield !== bot.shield) ctx.hudVitalDirty = true;
  if (bot.champion === 'yone' && previousShieldTimer > 0 && bot.shieldTimer <= 0) soundFX.playYoneGameSfx('wShieldEnd');
  if (bot.spirit) bot.spirit.remaining = Math.max(0, bot.spirit.remaining - dt);

  if (followingPlatformRoute) return false;

  if ((e.shenTauntedUntil ?? 0) > ctx.time && ctx.player.hp > 0 &&
      e.airborneTimer <= 0 && e.suspendedTimer <= 0 && !e.stunnedUntilLanding && (e.stunTimer ?? 0) <= 0 &&
      (!ctx.dev.isDevMode || (ctx.dev.enemyAiActive && !ctx.dev.panelOpen))) {
    bot.action = null;
    if (bot.ionian) {
      bot.ionian.cast = undefined;
      bot.ionian.visual.shenRBot = undefined;
    }
    const p = ctx.player;
    const x = e.x + e.w / 2;
    const gap = p.x + p.w / 2 - x;
    const dir = gap < 0 ? -1 : 1;
    e.facing = dir;
    const reach = bot.champion === 'karma' ? 380 : 84;
    const span = e.onGround ? getWalkableSpanAt(REGIONS[ctx.save.currentRegion],x,e.y + e.h,e.w) : null;
    const close = Math.abs(gap) <= reach && Math.abs(e.y - p.y) <= 64;
    e.vx = !close && span && canStepInDirection(REGIONS[ctx.save.currentRegion],x,e.y + e.h,e.w,dir,6)
      ? botMoveSpeed(e) * dir : 0;
    if (close && bot.cooldowns.basic <= 0) {
      bot.cooldowns.basic = getChampionBasicAttackTime(bot.champion,bot.level);
      damageDevBotPlayer(ctx,e,e.atk * .85,'basic',e.name + ' · Khiêu khích','normal','physical');
      if (bot.ionian) {
        const v = bot.ionian.visual;
        v.actionKind = 'basic';
        v.shenBasicEmpowered = false;
        v.actionTimer = v.actionDuration = .22;
      }
    }
    return false;
  }

  if (isPlayableIonianAlly(bot.champion)) return updateIonianBot(ctx, e, bot, bot.champion, dt);

  if (e.airborneTimer > 0 || e.stunnedUntilLanding || (e.stunTimer ?? 0) > 0) {
    bot.action = null;
    e.vx *= 0.94;
    return false;
  }
  if (ctx.dev.isDevMode && ctx.dev.panelOpen) {
    bot.action = null;
    e.vx = 0;
    return false;
  }

  const p = ctx.player;
  const dx = p.x + p.w / 2 - (e.x + e.w / 2);
  const dy = p.y + p.h / 2 - (e.y + e.h / 2);
  const distance = Math.abs(dx);
  const facing: 1 | -1 = dx >= 0 ? 1 : -1;

  if (bot.action) return advanceBotMove(ctx, e, bot, dt);
  if (isYonePlayerUntargetable(ctx.getChampion(),ctx.yone.action)) {e.vx=0;return false;}
  if (bot.q3Recovery > 1e-6) return false;
  if (bot.spirit?.remaining === 0) {
    startBotMove(ctx, e, bot, 'recall');
    return advanceBotMove(ctx, e, bot, dt);
  }

  e.facing = facing;
  if ((ctx.dev.isDevMode && !ctx.dev.enemyAiActive) || (!ctx.dev.isDevMode && distance > 540 && !(isForestYone(ctx, e) && e.bossEngaged))) {
    e.vx = 0;
    return false;
  }

  if (bot.champion === 'yasuo') {
    const threat = predictBotWindWall(ctx, e, BOT_MOVES.yasuo.w!.at);
    if (threat?.covered) { e.vx = 0; return false; }
    if (threat && bot.cooldowns.w <= 0) {
      e.facing = threat.facing;
      startBotMove(ctx, e, bot, 'w');
      return advanceBotMove(ctx, e, bot, dt);
    }
  }

  // Reactive E uses the normal cast (no animation cancellation or extended immunity).
  // The player combat update runs before enemies, so reserve the current dt.
  if (bot.champion==='yone' && bot.cooldowns.e<=0 && !bot.spirit && e.onGround &&
      canSpendYoneEForThreat(ctx,e,facing,dt)) {
    startBotMove(ctx,e,bot,'e');
    return advanceBotMove(ctx,e,bot,dt);
  }
  const playerAction = ctx.yone.action;
  const playerStrike = playerAction?.kind === 'q3' || playerAction?.kind === 'r'
    ? YONE_MOVES[playerAction.kind].strike : null;
  const dodgeLine = playerAction && playerStrike && playerAction.elapsed >= 0.10 && shouldDodgeLine(e, {
    x: playerAction.x + p.w / 2, y: playerAction.y + p.h / 2, facing: playerAction.facing,
    reach: playerStrike.reach, height: playerStrike.height + (playerAction.kind === 'q3' ? e.h * 0.25 : 0),
    at: playerStrike.at - playerAction.elapsed, bodyHit: playerAction.kind === 'r',
  });
  if (e.onGround && bot.jumpCooldown <= 0 && (dodgeLine ||
    ctx.tornadoes.some((tor) => !tor.owner && shouldDodgeTornado(e, tor)))) {
    bot.jumpCooldown = BOT_DODGE_COOLDOWN;
    bot.jumpCount = 1;
    e.vy = -BOT_DODGE_JUMP_SPEED*botJumpSpeedScale(e);
    e.onGround = false;
    return false;
  }
  const region = REGIONS[ctx.save.currentRegion];
  const center = e.x + e.w / 2;
  const botSpan = e.onGround ? getWalkableSpanAt(region, center, e.y + e.h, e.w) : null;
  if (e.onGround && bot.champion === 'yone' && bot.qStacks >= 2 && bot.cooldowns.q <= 0) {
    const dash = BOT_MOVES.yone.q3!.dash!;
    const minLeft = botSpan ? botSpan.minCenter - e.w / 2 : 20;
    const maxLeft = botSpan ? botSpan.maxCenter - e.w / 2 : region.width - e.w - 20;
    for (const tor of ctx.tornadoes) {
      if (tor.owner) continue;
      const direction = tornadoEscapeDashDirection(e, tor, dash, minLeft, maxLeft);
      if (!direction) continue;
      e.facing = direction;
      startBotMove(ctx, e, bot, 'q3');
      return advanceBotMove(ctx, e, bot, dt);
    }
  }
  if (e.onGround && bot.champion === 'yone' && ctx.getChampion() === 'yasuo' &&
    shouldSpaceReadyTornado(distance, Math.abs(dy), p.qStacks >= 2)) {
    const retreatDir: 1 | -1 = facing === 1 ? -1 : 1;
    const canRetreat = !botSpan || canStepInDirection(region, center, e.y + e.h, e.w, retreatDir, 6);
    e.vx = canRetreat ? retreatDir * botMoveSpeed(e) : 0;
    return false;
  }
  const policy = bot.champion === 'yasuo' ? bot.yasuoPolicy ?? BASELINE_YASUO_BOT_POLICY : bot.yonePolicy ?? BASELINE_YONE_BOT_POLICY;
  const opponentAttacking = p.attackAnimTimer > 0 || p.dashingTimer > 0 || ctx.yone.action !== null;
  if (bot.thinkDelay === 0) {
    const playerActionSpec = playerAction && (playerAction.kind === 'q3' || playerAction.kind === 'r')
      ? YONE_MOVES[playerAction.kind].strike : undefined;
    const opening = !!(playerAction && playerActionSpec && playerAction.elapsed > playerActionSpec.at + 0.07)
      || (p.attackAnimTimer > 0 && p.attackAnimTimer < 0.12);
    const playerCenter = p.x + p.w / 2;
    const sameLane = !!botSpan && p.onGround && e.onGround && Math.abs(p.y + p.h - e.y - e.h) < 10 &&
      playerCenter >= botSpan.minCenter && playerCenter <= botSpan.maxCenter;
    const interceptTime = 0.18 + distance / YASUO_TORNADO.speed;
    const futureDy = p.onGround ? dy : dy + p.vy * interceptTime + 0.5 * GRAVITY * interceptTime * interceptTime;
    bot.thinkDelay = policy.thinkPeriod + (e.uid % 3) * 0.03;
    const playerOnHigherLevel = dy < -72 && distance < 310;
    if (bot.jumpCooldown <= 0 && e.onGround && playerOnHigherLevel) {
      bot.jumpCooldown = 0.30;
      bot.jumpCount = 1;
      e.vy = -760;
      e.vx = facing * botMoveSpeed(e);
      return false;
    }
    const move = chooseBotMove(bot, {
      distance,
      height: Math.abs(dy),
      opponentAttacking,
      safeDashLane: sameLane,
      opponentOpening: opening,
      opponentGrounded: p.onGround,
      opponentForwardSpeed: p.vx * facing,
      tornadoInterceptHeight: sameLane ? 0 : futureDy,
      projectileInbound: false,
      opponentAirborne: !p.onGround,
      opponentKnockedUp: ctx.duelKnockup > 0 && !p.onGround && !ctx.duelStunnedUntilLanding,
      opponentInvuln: p.invulnTimer,
      executeReady: (bot.spirit?.damage ?? 0) > 0 && p.hp <= p.maxHp * YONE_EXECUTE_HP_RATIO,
      healthRatio: e.hp / e.maxHp,
    });
    if (move) {
      startBotMove(ctx, e, bot, move);
      return advanceBotMove(ctx, e, bot, dt);
    }
  }

  const speed = botMoveSpeed(e);
  if (!e.onGround && bot.jumpCooldown > 1.35) return false;
  const canTradeBasic = bot.cooldowns.q > 0.14 && bot.cooldowns.basic <= 0.20;
  const neural = bot.champion === 'yasuo' && ctx.dev.isDevMode ? bot.yasuoPolicy?.neuralSpacing : undefined;
  const spacing = canTradeBasic ? 72 : neural ? inferYasuoNeuralSpacing(neural, {
    distance, height: Math.abs(dy), closingSpeed: (e.vx - p.vx) * facing, opponentAttacking,
    qAvailable: bot.cooldowns.q <= 0, healthAdvantage: e.hp / e.maxHp - p.hp / p.maxHp,
  }, policy.pursuitSpacing) : policy.pursuitSpacing;
  const desiredVx = distance > spacing ? facing * speed : distance < policy.retreatBefore && opponentAttacking ? -facing * speed * 0.7 : 0;
  if (desiredVx !== 0 && botSpan) {
    const moveDir: 1 | -1 = desiredVx > 0 ? 1 : -1;
    e.vx = canStepInDirection(region, center, e.y + e.h, e.w, moveDir, 4) ? desiredVx : 0;
  } else {
    e.vx = desiredVx;
  }
  return false;
}

/** Predict only visible, committed threats that can be evaded by the actual E window. */
export function canSpendYoneEForThreat(ctx:GameEngineContext,e:EnemyEntity,facing:1|-1,dt:number):boolean{
 const horizon=YONE_E_UNTARGETABLE_SECONDS-dt-1e-6;
 if(horizon<=0)return false;
 const soon=(t:number)=>t>1e-8&&t<=horizon;
 const p=ctx.player,action=ctx.getChampion()==='yone'?ctx.yone.action:null;
 if(action&&(action.kind==='q3'||action.kind==='r')){
   const strike=YONE_MOVES[action.kind].strike;
   const at=action.kind==='q3'?strike.at/getChampionAttackSpeedScale('yone',ctx.save.level):strike.at;
   if(soon(at-action.elapsed)){
     const x=action.x+p.w/2,y=action.y+p.h/2;
     if(action.kind==='r'?yoneRReachesBody(e,x,y,action.facing,strike.reach,strike.height):
       (e.x+e.w/2-x)*action.facing>=-e.w/2&&(e.x+e.w/2-x)*action.facing<=strike.reach+e.w/2&&Math.abs(e.y+e.h/2-y)<=strike.height+e.h*.25)return true;
   }
 }
 const ire=ctx.getChampion()==='irelia'?ctx.allyChampion:undefined;
 if(ire?.ireliaECut&&ire.ireliaECutDelay!==undefined&&soon(ire.ireliaECutDelay)&&ireliaECutHits(ire.ireliaECut,e))return true;
 // For traveling shots, E must both intercept now and fully clear the shot
 // before immunity ends. A homing shot or wide lingering tornado is not a free evade.
 const dash=BOT_MOVES.yone.e!.dash!;
 const region=REGIONS[ctx.save.currentRegion];
 const span=getWalkableSpanAt(region,e.x+e.w/2,e.y+e.h,e.w);
 if(!span)return false;
 const end=limitSkillTravelX(ctx,e,Math.max(span.minCenter-e.w/2,Math.min(span.maxCenter-e.w/2,e.x+facing*dash.distance)),20,false);
 const candidates=[...ctx.projectiles.filter(x=>x.fromPlayer&&!x.homing&&x.isSkill),...ctx.tornadoes.filter(x=>!x.owner&&!x.hitIds.has(e.uid))];
 for(const shot of candidates){
   if(!shot.vx||(e.x+e.w/2-shot.x)*shot.vx<0)continue;
   const projectile='fromPlayer' in shot?shot:undefined;
   if(projectile?.lockedTargetOnly)continue;
   const overlaps=(body:EnemyEntity,t0:number,t1:number)=>{
     const x0=shot.x+shot.vx*t0,x1=shot.x+shot.vx*t1;
     if(!projectile)return tornadoTouchesBody(body,x0,x1,shot.y,shot.radius);
     const y0=shot.y+projectile.vy*t0,y1=shot.y+projectile.vy*t1;
     return Math.min(x0,x1)-shot.radius<=body.x+body.w&&Math.max(x0,x1)+shot.radius>=body.x&&
       Math.min(y0,y1)-shot.radius<=body.y+body.h&&Math.max(y0,y1)+shot.radius>=body.y;
   };
   if(!overlaps(e,0,Math.min(horizon,shot.life)))continue;
   let safe=true;
   for(let t=horizon;t<Math.min(.26,shot.life);t+=.01){
     const progress=Math.max(0,Math.min(1,(t-dash.start)/(dash.end-dash.start)));
     if(overlaps({...e,x:e.x+(end-e.x)*progress},t,Math.min(t+.01,shot.life))){safe=false;break;}
   }
   if(safe)return true;
 }
 return false;
}

function startBotMove(ctx: GameEngineContext, e: EnemyEntity, bot: ChampionBotState, move: BotMoveId): void {
  let spec = BOT_MOVES[bot.champion][move];
  if (!spec) return;
  if (move === 'basic') spec = { ...spec, cooldown: getChampionBasicAttackTime(bot.champion, bot.level) };
  if (move === 'q1' || move === 'q2' || move === 'q3' || isBotEQ(move)) {
    const qSpeedScale = getChampionAttackSpeedScale(bot.champion, bot.level);
    spec = {
      ...spec,
      duration: bot.champion === 'yasuo' && move === 'q3'
        ? spec.at / qSpeedScale + YASUO_TORNADO_RECOVERY
        : spec.duration / qSpeedScale,
      at: spec.at / qSpeedScale,
      cooldown: isBotEQ(move) ? SWEEPING_BLADE.missCooldown : move === 'q3'
        ? Q3_MIN_COOLDOWN
        : getChampionQCooldown(bot.champion, bot.level),
    };
  }
  if (move === 'recall' && bot.spirit) {
    const duration = getYoneRecallDuration(e, bot.spirit);
    spec = { ...spec, duration, at: duration };
  }
  const p = ctx.player;
  const yasuoR = bot.champion === 'yasuo' && move === 'r';
  const facing = e.facing;
  const region = REGIONS[ctx.save.currentRegion];
  const destination = yasuoR ? p.x + p.w / 2 - e.w / 2 - facing * 44 : e.x + facing * (spec.dash?.distance ?? 0);
  const dashSpan = !yasuoR && move !== 'recall' && e.onGround
    ? getWalkableSpanAt(region, e.x + e.w / 2, e.y + e.h, e.w)
    : null;
  const minEndX = dashSpan ? dashSpan.minCenter - e.w / 2 : 20;
  const maxEndX = dashSpan ? dashSpan.maxCenter - e.w / 2 : region.width - e.w - 20;
  if (move !== 'recall' && !(move === 'w' && bot.champion === 'yasuo')) e.botEngaged = true;
  bot.action = {
    move,
    spec,
    elapsed: 0,
    rGroundedAtCast: move === 'r' && bot.champion === 'yone' ? e.onGround : undefined,
    x: e.x,
    y: e.y,
    endX: yasuoR || move==='recall' ? Math.max(minEndX,Math.min(maxEndX,destination)) : limitSkillTravelX(ctx,e,Math.max(minEndX,Math.min(maxEndX,destination)),20,false),
    endY: yasuoR ? p.y + p.h - e.h - 18 : e.y,
    facing,
    impacts: [],
  };
  if (bot.champion === 'yone' && move === 'w') preloadYoneWHitEffect();
  e.vx = 0;
  if (spec.slot) bot.cooldowns[spec.slot] = spec.cooldown ?? 0;
  if (move === 'q3' || move === 'eq3') {
    bot.qStacks = bot.qTimer = 0;
    bot.q3ReadyFadeTimer = 0.24;
  }
  if (move === 'basic' && bot.champion === 'yone') bot.nextRight = !bot.nextRight;
  if (move === 'basic' && bot.champion === 'yasuo') bot.basicAttackVariant = Math.random() < 0.5 ? 1 : 2;
  if (isBotEQ(move)) bot.cooldowns.q = move==='eq3'?Q3_MIN_COOLDOWN:getChampionQCooldown('yasuo',bot.level);
  if (move === 'e' && bot.champion === 'yone') {
    bot.spirit = { x: e.x, y: e.y, facing, remaining: YONE_SPIRIT_DURATION, damage: 0 };
    soundFX.playYoneEVoice('cast', 'bot');
    if (!soundFX.playYoneGameSfx('eCast')) soundFX.playDash();
  }
  if (move === 'recall' && bot.spirit) {
    if (bot.champion === 'yone') { soundFX.playYoneEVoice('recall', 'bot'); soundFX.playYoneGameSfx('eSheath'); }
    bot.action.facing = e.x >= bot.spirit.x ? 1 : -1;
    e.facing = bot.action.facing;
  }
  if (yasuoR) {
    Object.assign(bot,yasuoUltShield(e.resource,e.maxHp,bot.shield,spec.duration));
    ctx.hudVitalDirty=true;
    soundFX.playYasuoSfx('shieldOn');
    ctx.duelStunnedUntilLanding = true;
    p.vx = p.vy = 0;
  }
  if (move === 'r') {
    if (bot.champion === 'yone') soundFX.playYoneR('charge');
    else if (!soundFX.playYasuoSfx('rCast')) soundFX.playLastBreath();
  }
  if (bot.champion === 'yone') {
    if (move === 'basic' && !soundFX.playYoneGameVoice('attackVoice', false, 'bot')) soundFX.playYoneGameVoice('attackGrunt', false, 'bot');
    if (move === 'q1' || move === 'q2') soundFX.playYoneGameVoice('qVoice', false, 'bot');
    if (move === 'q3') soundFX.playYoneGameVoice('q3Voice', true, 'bot');
    if (move === 'w') soundFX.playYoneGameVoice('wVoice', false, 'bot');
  } else if (bot.champion === 'yasuo') {
    if (move === 'basic' && !soundFX.playYasuoVoice('attackVoice', false, 'bot')) soundFX.playYasuoVoice('attackGrunt', false, 'bot');
    if (move === 'q1' || move === 'q2' || move==='eq1' || move==='eq2') soundFX.playYasuoVoice(move === 'q1' || move==='eq1' ? 'q1Voice' : 'q2Voice', false, 'bot');
    if (move === 'q3' || move === 'eq3') soundFX.playYasuoVoice('q3Voice', true, 'bot');
    if (move === 'w') soundFX.playYasuoVoice('wVoice', false, 'bot');
    if (move === 'r') soundFX.playYasuoVoice('rVoice', true, 'bot');
    if (move === 'e' || isBotEQ(move)) {
      if (!soundFX.playYasuoSfx('eCast')) soundFX.playDash();
      if (move === 'e') soundFX.playYasuoVoice('eVoice', false, 'bot');
    }
  }
  if (move !== 'basic') {
    const key = move === 'recall' ? 'E ↩' : isBotEQ(move) ? 'E + Q'+move.slice(-1) : move.toUpperCase();
    spawnFloatingText(ctx, e.x + e.w / 2, e.y - 21, key, ENEMY_TEMPLATES[e.kind].accentColor, 0.84);
  }
}

function advanceBotMove(ctx: GameEngineContext, e: EnemyEntity, bot: ChampionBotState, dt: number): boolean {
  const action = bot.action;
  if (!action) return false;
  const { move, spec, facing } = action;
  const previous = action.elapsed;
  action.elapsed = Math.min(spec.duration, previous + dt);
  e.facing = facing;
  e.vx = 0;

  if (move === 'recall' && bot.spirit) {
    if (bot.champion === 'yone' && previous <= YONE_RECALL_WINDUP && action.elapsed > YONE_RECALL_WINDUP &&
      !soundFX.playYoneGameSfx('eReturn')) soundFX.playDash();
    const position = sampleYoneRecall(action, bot.spirit, action.elapsed, spec.duration);
    e.x = position.x;
    e.y = position.y;
    e.vy = 0;
    if (action.elapsed > YONE_RECALL_WINDUP) e.onGround = false;
  } else if (spec.dash) {
    const progress = Math.max(0, Math.min(1, (action.elapsed - spec.dash.start) / (spec.dash.end - spec.dash.start)));
    e.x = action.x + (action.endX - action.x) * progress;
    e.y = action.y + (action.endY - action.y) * progress;
    e.vy = 0;
    if (move === 'r' && bot.champion === 'yasuo') e.onGround = false;
  }

  if (previous < spec.at && action.elapsed >= spec.at) {
    if (move === 'q3' && bot.champion === 'yone') bot.q3Recovery = Math.max(0, YONE_Q3_RECOVERY - (previous + dt - spec.at));
    resolveBotMove(ctx, e, bot, action);
  }
  if (move === 'r' && bot.champion === 'yone' && crossesYoneRGust(previous, action.elapsed, spec.at, !!action.rDidHit)) {
    soundFX.playYoneR('gust');
  }
  if (action.elapsed >= spec.duration) {
    if (spec.dash || move==='recall') Object.assign(e,safeSkillDestination(ctx,e,e.x,e.y,false,false));
    if (bot.champion==='yasuo' && move==='r') bot.shieldTimer=Math.min(bot.shieldTimer,YASUO_R_SHIELD_AFTER);
    bot.action = null;
    bot.thinkDelay = Math.max(bot.thinkDelay, 0.12);
  }
  return Boolean(spec.dash || move === 'recall');
}

function resolveBotMove(
  ctx: GameEngineContext,
  e: EnemyEntity,
  bot: ChampionBotState,
  action: NonNullable<ChampionBotState['action']>
): void {
  const { move, spec, facing } = action;
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;
  const ex = e.x + e.w / 2;
  const ey = e.y + e.h / 2;
  const yasuo = bot.champion === 'yasuo';
  const damage = e.atk * spec.power;

  if (move === 'recall' && bot.spirit) {
    const dealt = bot.spirit.damage;
    bot.spirit = null;
    bot.cooldowns.e = YONE_COOLDOWNS.E;
    soundFX.playYoneGameSfx('eEnd');
    if (dealt > 0) {
      soundFX.playYoneGameSfx('ePop');
      const execute = p.hp <= p.maxHp * YONE_EXECUTE_HP_RATIO;
      damageDevBotPlayer(
        ctx,e,
        execute ? p.hp : dealt * YONE_E_ECHO_RATIO,
        'skill',
        `${e.name} (${execute ? 'E Kết Liễu' : 'E Nhập Xác'})`,
        execute ? 'execute' : 'echo'
      );
    }
    spawnBurst(ctx, ex, ey, '#fb315b', 12, 155);
    return;
  }
  if (move === 'e' && !yasuo) {
    soundFX.playYoneGameSfx('eActivate');
    spawnBurst(ctx, ex, ey, '#fb315b', 9, 145);
    return;
  }
  if (move === 'w' && yasuo) {
    ctx.windWalls.push({
      ...botWindWallBounds(e, facing),
      facing,
      life: 3.2,
      maxLife: 3.2,
      owner: e,
    });
    if (!soundFX.playYasuoSfx('wCast')) soundFX.playWindWall();
    return;
  }
  if (move === 'q3' && yasuo) {
    ctx.tornadoes.push({
      x: ex + facing * 24,
      y: ey,
      vx: YASUO_TORNADO.speed * facing,
      radius: 48,
      life: YASUO_TORNADO.life,
      damage,
      hitIds: new Set(),
      rotation: 0,
      owner: e,
    });
    if (!soundFX.playYasuoSfx('q3Cast')) soundFX.playTornado();
    return;
  }

  const line = ((move === 'r' || move === 'q3') && !yasuo) || move === 'e';
  const startX = line ? action.x + e.w / 2 : ex;
  const startY = line ? action.y + e.h / 2 : ey;
  const dx = (px - startX) * facing;
  const inFront = isBotEQ(move) || (move === 'r' && yasuo) || dx >= -p.w / 2;
  const hitHeight = move === 'basic' ? 45 : 68;
  const hit = move === 'r' && !yasuo
    ? yoneRReachesBody(p, startX, startY, facing, spec.reach, YONE_MOVES.r.strike.height)
    : (move==='eq1'||move==='eq2') ? Math.hypot(px-ex,py-ey)<=spec.reach+p.w*.4 : inFront && Math.abs(dx) <= spec.reach + p.w / 2 && Math.abs(py - startY) <= hitHeight;
  const label = move === 'basic' ? 'Đánh thường' : isBotEQ(move) ? 'E + Q'+move.slice(-1) : move.toUpperCase();
  if (move === 'q1' || move === 'q2' || isBotEQ(move)) {
    const spin = isBotEQ(move);
    ctx.slashArcs.push({
      x: spin ? ex : startX + facing * 12,
      y: startY,
      facing,
      angle: 0,
      radius: spin ? 74 : spec.reach * 0.70,
      life: 0.17,
      maxLife: 0.17,
      color: yasuo ? '#8ae7ff' : '#fb3467',
      kind: spin ? 'q_spin' : 'q_thrust',
    });
  }
  if (move === 'r' && !yasuo) action.impacts.push({ x: hit ? px : startX + facing * 153, y: hit ? py : startY });
  if (move === 'r' && bot.champion === 'yone') {
    soundFX.playYoneR('dash');
    soundFX.playYoneRVoice('bot');
  }
  else if (bot.champion === 'yone') {
    const cast = move === 'q3' ? 'q3Cast' : move === 'w' ? 'wCast' : move === 'basic'
      ? bot.nextRight ? 'basicCast' : 'basicSpiritCast' : 'qCast';
    if (!soundFX.playYoneGameSfx(cast)) soundFX.playSlash(move === 'q3');
  } else if (yasuo && move !== 'e' && move !== 'r') {
    if (!soundFX.playYasuoSfx(move === 'basic' ? 'basicCast' : isBotEQ(move) ? 'eqCast' : 'qCast')) soundFX.playSlash(move === 'eq3');
  }
  if (!hit) return;

  const critical = move === 'eq3' || (yasuo && move === 'r') || Math.random() < getChampionCritChance(bot.level);
  const kind = (yasuo && move === 'e') || (!yasuo && (move === 'w' || move === 'r' || (move === 'basic' && !bot.nextRight))) ? 'magic' : 'physical';
  const dealt = damageDevBotPlayer(
    ctx,e,
    damage * (critical ? CRITICAL_DAMAGE_MULTIPLIER : 1),
    move === 'basic' ? 'basic' : 'skill',
    `${e.name} (${label})`,
    'normal',
    critical && kind !== 'magic' ? 'crit' : kind,
    critical
  );
  if (dealt === null) return;
  if (yasuo) soundFX.playYasuoSfx(move === 'r' ? 'rLand' : move === 'e' ? 'eHit' : isBotEQ(move) ? 'eqHit'
    : move === 'basic' ? critical ? 'critHit' : 'basicFlesh' : 'qHit');
  if (move === 'r' && bot.champion === 'yone') {
    action.rDidHit = true;
    soundFX.playYoneR('hit');
  }
  if (bot.champion === 'yone' && move === 'w') addYoneWHitEffect(ctx.slashArcs, p, facing);
  if (bot.champion === 'yone' && move !== 'r') {
    soundFX.playYoneGameSfx(move === 'q3' ? 'q3Hit' : move === 'w' ? 'wHit' : move === 'basic' ? 'basicFlesh' : 'qHit');
  }
  if (bot.spirit) {
    if (bot.spirit.damage === 0 && dealt > 0) soundFX.playYoneGameSfx('eMark');
    bot.spirit.damage += dealt;
  }
  if (move === 'q1' || move === 'q2' || move==='eq1' || move==='eq2') {
    if (yasuo && bot.qStacks === 1) soundFX.playYasuoSfx('qReady');
    if (bot.champion === 'yone' && bot.qStacks === 1) soundFX.playYoneGameSfx('q3Ready');
    bot.qStacks = Math.min(2, bot.qStacks + 1);
    bot.qTimer = 8;
  } else if (move === 'w' && !yasuo) {
    bot.shield = Math.round(damage * 0.72);
    bot.shieldTimer = 2;
    bot.yoneWShieldRemaining = bot.shieldTimer;
    soundFX.playYoneGameSfx('wShield');
    ctx.hudVitalDirty = true;
  }
  if (yasuo && (move === 'e' || isBotEQ(move))) {
    bot.targetLock = SWEEPING_BLADE.markDuration;
    bot.cooldowns.e = Math.max(0, SWEEPING_BLADE.hitCooldown - action.elapsed);
  }
  if (move === 'q3' || move === 'eq3' || (move === 'r' && !yasuo)) knockupDuelPlayer(ctx);
}

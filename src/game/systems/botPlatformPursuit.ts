import {botMoveSpeed,botJumpSpeedScale} from './devBotGear';
import type { EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import type { GameEngineContext } from './context';
import { GRAVITY } from './physics';
import { FALLS_ROPE } from './spiritFalls';
import type { RegionId } from '../types';
import { SHEN_Q_SLOW_MOVE_SCALE } from '../champions/shenKit';
import { getIreliaRMoveScale } from './ireliaRVisual';
import { findSafePlatformRoute, type MeleeJumpPlan } from './meleeTargeting';
import { getWalkableSpanAt, type WalkableSpan } from './terrainAwareness';

const BOT_JUMP_SPEED = 755;
const DROP_THROUGH_SECONDS = .24;
const RETRY_SECONDS = .22;
type Route = { plan: MeleeJumpPlan; target: string; dropTime: number };
type FailedRoute = { key: string; retryAt: number };
const routes = new WeakMap<EnemyEntity, Route>();
const failed = new WeakMap<EnemyEntity, FailedRoute>();
type TerrainLink={x:number;fromY:number;toY:number;seconds:number};
const terrainLinks:Partial<Record<RegionId,readonly TerrainLink[]>>={
  ionia_spirit_falls:[
    {x:FALLS_ROPE.x,fromY:FALLS_ROPE.lowY,toY:FALLS_ROPE.topY,seconds:1.45},
    {x:FALLS_ROPE.x,fromY:FALLS_ROPE.topY,toY:FALLS_ROPE.lowY,seconds:1.45},
  ],
};
const climbing=new WeakMap<EnemyEntity,{link:TerrainLink;elapsed:number}>();
const managedFrame=new WeakSet<EnemyEntity>();
export function consumeBotClimbFrame(e:EnemyEntity):boolean {
  const managed=managedFrame.has(e);managedFrame.delete(e);return managed;
}
function advanceLink(e:EnemyEntity,link:TerrainLink,dt:number,elapsed:number) {
  const progress=Math.min(1,(elapsed+dt)/link.seconds);
  const ease=progress*progress*(3-2*progress);
  e.x=link.x-e.w/2;e.y=link.fromY+(link.toY-link.fromY)*ease-e.h;
  e.vx=e.vy=0;e.onGround=progress>=1;
  managedFrame.add(e);
  if(progress>=1) {climbing.delete(e);if(e.bot)e.bot.jumpCount=0;}
  else climbing.set(e,{link,elapsed:elapsed+dt});
}

const spanKey=(span:WalkableSpan)=>[span.minX,span.maxX,span.y].join(':');
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

export function cancelBotPlatformRoute(enemy: EnemyEntity): void {
  routes.delete(enemy);
  failed.delete(enemy);
  climbing.delete(enemy);
  managedFrame.delete(enemy);
}

export function botPlatformDropThrough(enemy: EnemyEntity): boolean {
  return (routes.get(enemy)?.dropTime ?? 0) > 0;
}

/** Estimate the player's next footing instead of aborting a planned route whenever they jump. */
function targetFooting(ctx:GameEngineContext):{span:WalkableSpan;x:number}|undefined {
  const p=ctx.player,region=REGIONS[ctx.save.currentRegion];
  const x=p.x+p.w/2, y=p.y+p.h;
  if(p.onGround) {
    const span=getWalkableSpanAt(region,x,y,p.w);
    return span?{span,x}:undefined;
  }
  // Use the same solid/one-way support rules as the engine, including the drop button.
  const step=1/60;
  let foot=y,velocity=p.vy,center=x;
  for(let elapsed=0; elapsed<1.55; elapsed+=step) {
    center=clamp(center+p.vx*step,p.w/2+12,region.width-p.w/2-12);
    velocity=Math.min(980,velocity+GRAVITY*step);
    const next=foot+velocity*step;
    if(velocity>=0) {
      const hit=region.platforms.filter(pl=>(!pl.oneWay||elapsed>=(p.dropThroughTimer??0)) &&
        foot<=pl.y+10&&next>=pl.y&&center+p.w/2>pl.x+4&&center-p.w/2<pl.x+pl.w-4).sort((a,b)=>a.y-b.y)[0];
      if(hit) {
        const sx=clamp(center,hit.x+4,hit.x+hit.w-4);
        const span=getWalkableSpanAt(region,sx,hit.y,p.w);
        return span?{span,x:sx}:undefined;
      }
    }
    foot=next;
  }
}

/** All active champion opponents on every map use the same platform route. Non-champion
 * trial bosses can also opt in; campaign sentries keep their explicit patrol boundaries. */
export function updateBotPlatformPursuit(ctx: GameEngineContext, e: EnemyEntity, dt: number): boolean {
  const { player, dev } = ctx, bot=e.bot;
  const taunted=(e.shenTauntedUntil??0)>ctx.time;
  const active=dev.isDevMode ? (dev.enemyAiActive||taunted)&&!dev.panelOpen :
    !!bot&&(taunted||e.bossEngaged||e.botEngaged||e.aggroAlert);
  if(!active||(!bot&&(!e.isBoss||ctx.save.currentRegion!=='ionia_village'))||e.bridgeSkirmish||
      player.hp<=0||e.dead||e.suspendedTimer>0||e.airborneTimer>0||
      e.stunnedUntilLanding||(e.stunTimer??0)>0||bot?.action||
      (bot?.q3Recovery??0)>1e-6||(bot?.spirit?.remaining??1)<=dt||
      bot?.ionian?.cast||(bot?.ionian?.tether??0)>0||e.atakhanAction||
      (!bot&&(e.aiState==='windup'||e.aiState==='recover'))||dt<=0) {
    cancelBotPlatformRoute(e);
    return false;
  }
  const climb=climbing.get(e);
  if(climb){advanceLink(e,climb.link,dt,climb.elapsed);return true;}
  const region=REGIONS[ctx.save.currentRegion];
  const x=e.x+e.w/2,foot=e.y+e.h;
  const speed=botMoveSpeed(e);
  const scale=Math.min(getIreliaRMoveScale(ctx.slashArcs,e,x,foot,false),
    (e.shenQSlowUntil??0)>ctx.time?SHEN_Q_SLOW_MOVE_SCALE:1);
  const steer=(goalX:number)=>{
    const offset=goalX-x;
    e.vx=clamp(offset/Math.max(dt*scale,1e-6),-speed,speed);
    if(Math.abs(offset)>.5)e.facing=offset>0?1:-1;
  };
  let route=routes.get(e);
  if(route?.plan.launched&&!e.onGround) {
    route.dropTime=Math.max(0,route.dropTime-dt);
    steer(route.plan.landingX);
    return true;
  }
  if(!e.onGround) {routes.delete(e);return false;}
  const start=getWalkableSpanAt(region,x,foot,e.w);
  const target=targetFooting(ctx);
  if(!start||!target||spanKey(start)===spanKey(target.span)) {
    cancelBotPlatformRoute(e);return false;
  }
  let goal=target.span,targetX=target.x;
  // A ladder/vine/rope is a real bidirectional terrain edge, not a teleport or giant jump.
  // Prefer a link when it delivers to the target's actual floor.
  const link=(terrainLinks[region.id]??[]).find(l=>l.toY===goal.y&&l.fromY!==goal.y);
  if(link) {
    const entry=getWalkableSpanAt(region,link.x,link.fromY,e.w);
    if(entry&&spanKey(start)===spanKey(entry)){
      routes.delete(e);
      if(Math.abs(link.x-x)>.5){steer(link.x);return true;}
      advanceLink(e,link,dt,0);
      return true;
    }
    if(entry){goal=entry;targetX=link.x;}
  }
  const key=spanKey(goal);
  if(!route||route.target!==key||route.plan.launched||route.plan.launchY!==start.y) {
    const failureKey=[spanKey(start),key].join('>');
    const blocked=failed.get(e);
    if(blocked?.key===failureKey&&ctx.time<blocked.retryAt){routes.delete(e);return false;}
    const plan=findSafePlatformRoute(region,e,targetX,goal.y,dt,speed*scale,
      span=>spanKey(span)===key,{jumpSpeed:BOT_JUMP_SPEED*botJumpSpeedScale(e),maxFall:920,maxDrop:460,maxHops:Math.min(region.platforms.length,16)});
    if(!plan) {
      routes.delete(e);
      failed.set(e,{key:failureKey,retryAt:ctx.time+RETRY_SECONDS});
      return false;
    }
    failed.delete(e);
    route={plan,target:key,dropTime:0};
    routes.set(e,route);
  }
  const {plan}=route;
  e.devDrop=undefined;
  if(Math.abs(plan.launchX-x)>.5) {steer(plan.launchX);return true;}
  plan.launched=true;
  e.onGround=false;
  e.vy=plan.dropThrough?0:-BOT_JUMP_SPEED*botJumpSpeedScale(e);
  if(plan.dropThrough){e.y+=4;route.dropTime=DROP_THROUGH_SECONDS;}
  steer(plan.landingX);
  return true;
}

const MIN_DROP = 55;
const LANDING_MARGIN = 24;

/** Shared pursuit step for champion bots and regular bosses in the Dev room. */
export function updateFallbackBossDescent(ctx: GameEngineContext, enemy: EnemyEntity): boolean {
  const player = ctx.player;
  if (!ctx.dev.isDevMode || !ctx.dev.enemyAiActive || ctx.dev.panelOpen ||
      !enemy.isBoss || Boolean(enemy.bot) || player.hp <= 0 || enemy.dead ||
      (ctx.save.currentRegion === 'ionia_village' && (enemy.bot?.ionian?.tether ?? 0) > 0) ||
      enemy.airborneTimer > 0 || enemy.stunnedUntilLanding || enemy.suspendedTimer > 0) {
    enemy.devDrop = undefined;
    return false;
  }
  const footY = enemy.y + enemy.h;
  if (enemy.devDrop && (footY > enemy.devDrop.fromY + 12 || footY < enemy.devDrop.fromY - 1 ||
      (enemy.onGround && footY !== enemy.devDrop.fromY))) enemy.devDrop = undefined;

  if (!enemy.devDrop && enemy.onGround && player.onGround && !enemy.bot?.action && !enemy.atakhanAction &&
      enemy.aiState !== 'windup' && enemy.aiState !== 'recover') {
    const region = REGIONS[ctx.save.currentRegion];
    const x = enemy.x + enemy.w / 2;
    const playerX = player.x + player.w / 2;
    const playerY = player.y + player.h;
    if (playerY - footY <= MIN_DROP) return false;
    const upper = getWalkableSpanAt(region, x, footY, enemy.w);
    const lower = getWalkableSpanAt(region, playerX, playerY, enemy.w);
    if (!upper || !lower) return false;

    // An edge is usable only if it leaves the whole body above the same
    // continuous lower floor as the player, with space to start falling.
    const exits = ([-1, 1] as const).map(direction => ({
      direction,
      x: direction < 0 ? upper.minX - enemy.w / 2 : upper.maxX + enemy.w / 2,
    })).filter(exit => exit.x - LANDING_MARGIN >= lower.minCenter && exit.x + LANDING_MARGIN <= lower.maxCenter);
    const score = (exit: { x: number }) => Math.abs(exit.x - x) + Math.abs(exit.x - playerX);
    exits.sort((a, b) => score(a) - score(b));
    if (exits[0]) enemy.devDrop = { fromY: footY, direction: exits[0].direction };
  }

  if (!enemy.devDrop) return false;
  // Don't reverse immediately at the edge: otherwise collision can put the
  // boss right back on the platform before its feet have cleared the surface.
  enemy.facing = enemy.devDrop.direction;
  enemy.vx = enemy.facing * ENEMY_TEMPLATES[enemy.kind].speed;
  return true;
}

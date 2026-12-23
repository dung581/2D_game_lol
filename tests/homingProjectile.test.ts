import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { executeEnemyAttack, updateEnemies } from '../src/game/systems/enemies';
import { updateProjectiles } from '../src/game/systems/projectiles';
import { resolveHomingTarget, steerHomingProjectile } from '../src/game/systems/homingProjectile';

test('reusable guidance picks centers by target and turns at a capped speed', () => {
  const p = { x: 10, y: 15, w: 20, h: 20 };
  const mob = { x: 20, y: 15, w: 30, h: 20, uid: 7, dead: false };
  assert.deepEqual(resolveHomingTarget({ kind: 'enemy', uid: 7 }, p, [mob]), { x: 35, y: 25 });
  assert.equal(resolveHomingTarget({ kind: 'enemy', uid: 7 }, p, [{ ...mob, dead: true }]), undefined);
  const shot = { x: 0, y: 0, vx: 100, vy: 0 };
  steerHomingProjectile(shot, { x: 0, y: 50 }, 2, .1);
  assert.ok(Math.abs(Math.atan2(shot.vy, shot.vx) - .2) < 1e-8);
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 100) < 1e-8);
});

test('Đèo Gió melee hurts, arrows track Yasuo, and the actual Wind Wall blocks them', () => {
  const w = globalThis.window, img = globalThis.Image;
  const mute = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({ clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
  try {
    engine.startNewGame();
    const s = engine.state, p = s.player;
    const melee = s.enemies[0];
    p.x = melee.x - 14; p.y = melee.y + melee.h - p.h;
    s.yone.shield=Math.round(p.maxHp*.03);
    executeEnemyAttack(s, melee);
    assert.equal(p.maxHp - p.hp, 20, 'melee still costs HP after the first passive shield');
    const archer = s.enemies.find((e: any) => e.kind === 'shadow_archer');
    p.x = archer.x - 230; p.y = archer.y + archer.h - p.h; p.onGround = true;
    p.facing = 1; p.invulnTimer = 0; p.hp = p.maxHp; p.passiveCd = 0; s.yone.shield = 0; s.yone.shieldTimer = 0;
    archer.facing = -1;
    executeEnemyAttack(s, archer);
    s.yone.shield=Math.round(p.maxHp*.03);
    const arrow = s.projectiles[0];
    assert.equal(arrow.style, 'arrow');
    assert.equal(arrow.homing.target.kind, 'player');
    const initialVy = arrow.vy;
    p.y -= 52;
    for (let i = 0; i < 13; i++) updateProjectiles(s, 1 / 120);
    assert.ok(arrow.vy < initialVy - 15, 'arrow curves toward a moving target');
    for (let i = 0; i < 180 && s.projectiles.length; i++) updateProjectiles(s, 1 / 120);
    assert.equal(p.maxHp - p.hp, 26, 'arrow still costs HP after the first passive shield');
    p.y = archer.y + archer.h - p.h; p.invulnTimer = 0; p.hp = p.maxHp;
    engine.triggerSkillFromUi('W');
    assert.equal(s.windWalls.length, 1);
    executeEnemyAttack(s, archer);
    for (let i = 0; i < 180 && s.projectiles.length; i++) updateProjectiles(s, 1 / 120);
    assert.equal(s.projectiles.length, 0);
    assert.equal(p.hp, p.maxHp, 'Wind Wall absorbs the arrow before it reaches Yasuo');
  } finally {
    engine.destroy(); soundFX.setMuted(mute);
    Object.assign(globalThis, { window: w, Image: img });
  }
});

test('Đèo Gió melee can chase inside its ledge but turns back instead of following Yasuo off it', () => {
  const w = globalThis.window, img = globalThis.Image;
  const mute = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({ clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
  try {
    engine.startNewGame();
    const s = engine.state, p = s.player;
    const mob = s.enemies[2];
    s.enemies = [mob];
    const floorY = mob.y + mob.h;
    mob.x = mob.patrolMinX - mob.w / 2;
    p.x = mob.patrolMaxX - p.w / 2; p.y = floorY - p.h; p.onGround = true;
    const origin = mob.x;
    for (let i = 0; i < 20; i++) engine.update(1 / 120);
    assert.ok(mob.x > origin + 12, 'still pursues Yasuo inside its lane');
    for (const side of [-1, 1]) {
      mob.x = (side === -1 ? mob.patrolMinX + 1 : mob.patrolMaxX - 1) - mob.w / 2;
      mob.vx = side * 108; mob.facing = side;
      p.x = (side === -1 ? 640 : 1140) - p.w / 2;
      p.y = floorY - p.h; p.vy = 0; p.onGround = false;
      for (let i = 0; i < 25; i++) {
        engine.update(1 / 120);
        const x = mob.x + mob.w / 2;
        assert.ok(x >= mob.patrolMinX && x <= mob.patrolMaxX);
        assert.equal(mob.y + mob.h, floorY);
        assert.equal(mob.onGround, true);
      }
      assert.equal(mob.facing, -side, 'turns back into the lane');
    }
  } finally {
    engine.destroy(); soundFX.setMuted(mute);
    Object.assign(globalThis, { window: w, Image: img });
  }
});

test('Đèo Gió stalkers detect across neighboring terraces and pursue up or down, but never aim into open air', () => {
  const w = globalThis.window, img = globalThis.Image, mute = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
    {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startNewGame();
    const initial = engine.state, lowPlayer = initial.player;
    const thirdLedge = initial.enemies.find((e:any) => e.y + e.h === 928)!;
    initial.enemies = [thirdLedge];
    Object.assign(lowPlayer, {x:318-lowPlayer.w/2,y:1120-lowPlayer.h,onGround:true});
    for (let i=0;i<300;i++) {
      initial.time+=1/60; updateEnemies(initial,1/60);
      assert.ok(thirdLedge.onGround);
      assert.equal(thirdLedge.y+thirdLedge.h,928,'cannot pursue from the third ledge straight to the bottom');
    }
    Object.assign(thirdLedge,{x:1820,y:520-thirdLedge.h,facing:-1,vx:0});
    Object.assign(lowPlayer,{x:2380,y:520-lowPlayer.h,onGround:true});
    const outOfRangeX=thirdLedge.x;
    updateEnemies(initial,1/60);
    assert.ok(thirdLedge.x<outOfRangeX,'560px away on the same ledge is outside aggro');
    lowPlayer.x = 2280;
    const inRangeX=thirdLedge.x;
    updateEnemies(initial,1/60);
    assert.ok(thirdLedge.x>inRangeX,'460px away on the same ledge still triggers chase');

    for (const [from, startX, to, playerX] of [[1042,590,928,745],[634,1190,725,1125],[844,900,928,720]] as const) {
      engine.startNewGame();
      const s = engine.state, p = s.player;
      const enemy = s.enemies.find((e:any) => e.y+e.h===from)!;
      s.enemies = [enemy];
      Object.assign(enemy,{x:startX-enemy.w/2,attackCooldown:999});
      Object.assign(p,{x:playerX-p.w/2,y:to-p.h,onGround:true});
      for (let i=0;i<390 && !(enemy.onGround && enemy.y+enemy.h===to);i++) {
        s.time+=1/60; updateEnemies(s,1/60);
      }
      assert.equal(enemy.y+enemy.h,to,`must land from ${from} to ${to}`);
      assert.ok(enemy.onGround);
      Object.assign(p,{x:enemy.x-130,y:1300-p.h,onGround:false});
      for(let i=0;i<240;i++){
        s.time+=1/60; updateEnemies(s,1/60);
        assert.equal(enemy.y+enemy.h,to,'player in the void cannot bait a leap');
        assert.ok(enemy.onGround);
      }
    }
  } finally {
    engine.destroy(); soundFX.setMuted(mute);
    Object.assign(globalThis,{window:w,Image:img});
  }
});

test('detection clears ordinary aggro while engaged Forest Yone keeps the alert', () => {
  const w=globalThis.window,img=globalThis.Image,mute=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
    {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startNewGame();
    const s=engine.state;
    engine.loadRegion('ionia_forest');
    const p=s.player;
    const at=s.enemies.find((e:any)=>e.isBoss);
    assert.ok(at);
    for (const e of s.enemies) e.attackCooldown=999;
    const melee=s.enemies.find((e:any)=>e.attackType==='melee'&&!e.isBoss);
    const ranged=s.enemies.find((e:any)=>e.attackType==='ranged'&&!e.isBoss);
    assert.ok(melee && ranged);
    for (const enemy of [melee,ranged,at]) {
      const saved=s.enemies;
      s.enemies=[enemy];
      p.x=enemy.x-110; p.y=enemy.y;p.onGround=true;
      updateEnemies(s,1/60);
      assert.equal(enemy.aggroAlert,true,enemy.name);
      p.x=enemy.x+1300;
      updateEnemies(s,1/60);
      assert.equal(enemy.aggroAlert,enemy.kind==='boss_yone',enemy.name);
      s.enemies=saved;
    }
  } finally {
    engine.destroy();soundFX.setMuted(mute);
    Object.assign(globalThis,{window:w,Image:img});
  }
});

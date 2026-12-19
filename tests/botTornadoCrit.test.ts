import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChampionBot } from '../src/game/championBot';
import type { GameEngineContext } from '../src/game/systems/context';
import { updateTornadoes } from '../src/game/systems/projectiles';

test('bot tornado rolls caster crit chance and keeps knock-up whatever the roll', () => {
 const originalRandom=Math.random;
 try {
  for(const [level,roll,damage] of [[1,.06,173],[30,.10,233],[30,.13,173]] as const) {
   Math.random=()=>roll;
   const bot=createChampionBot('yasuo',level);
   const player={x:80,y:110,w:38,h:68,hp:1000,maxHp:1000,invulnTimer:0};
   const ctx={
    player, getChampion:()=> 'yone', time:0, save:{level:30},gameState:'PLAYING',
    dev:{isDevMode:true,godMode:false,damageLogs:[],logUid:0},
    yone:{action:null,shield:0,shieldTimer:0},duelKnockup:0,shakeTimer:0,shakeIntensity:0,
    windWalls:[],particles:[],floatingTexts:[],
    tornadoes:[{x:99,y:144,vx:640,radius:48,life:.5,rotation:0,damage:200,owner:{name:'Bot Yasuo',bot}}],
   } as unknown as GameEngineContext;
   updateTornadoes(ctx,1/120);
   assert.equal(player.hp,1000-damage);
   assert.ok(ctx.duelKnockup>0);
   assert.equal(ctx.tornadoes.length,0);
  }
 } finally {Math.random=originalRandom;}
});

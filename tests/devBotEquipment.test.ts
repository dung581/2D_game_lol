import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS,ENEMY_TEMPLATES} from '../src/game/worldData';
import {damageDevBotPlayer,damageEnemy,computeChampionStats} from '../src/game/systems/combat';
import {botGearDefense,botMoveSpeed,botCrowdControlScale,botJumpSpeedScale,botSkillCooldownScale,tickBotManaGear,createDevBotGear} from '../src/game/systems/devBotGear';
import {ioniaGearBonus,equippedGearCount} from '../src/game/systems/ioniaGear';
import {updateChampionBot} from '../src/game/champions/championBotRunner';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {GameHud} from '../src/components/GameHud';
import {GameModals} from '../src/components/GameModals';
import {createChampionBot} from '../src/game/championBot';
function withEngine(fn:(engine:any,s:any)=>void){
 const old={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{eng.startDevMode();fn(eng,eng.state);}finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,old);}
}
const spawn=(eng:any,s:any,id:string)=>{eng.selectDevUnit(id+'_bot');s.dev.panelOpen=false;return s.enemies.find((e:any)=>e.bot)};
test('all five Dev champion bots equip legal distinct builds with own stats and 99 HP / mana stock',()=>withEngine((eng,s)=>{
 for(const champ of ['yasuo','yone','irelia','shen','karma'] as const){
  const e=spawn(eng,s,champ),g=e.bot.devGear.gear,base=computeChampionStats(s.save.level,champ),bonus=ioniaGearBonus(g);
  assert.equal(equippedGearCount(g),3);assert.equal(e.hp,base.maxHp+bonus.maxHp);assert.equal(e.atk,Math.round(base.attack*.84)+bonus.attack);assert.equal(e.magicPower,base.magicPower+bonus.magicPower);
  assert.equal(e.bot.hpPotions,99);assert.equal(e.bot.devGear.mpPotions,champ==='karma'||champ==='irelia'?99:0);
  assert.equal(botMoveSpeed(e),ENEMY_TEMPLATES[e.kind as keyof typeof ENEMY_TEMPLATES].speed+(champ==='irelia'?30:25));
  const hud=buildHudSnapshot(s);assert.equal(hud.activeBoss?.devGear?.length,3);assert.equal(hud.activeBoss?.hpPotions,99);
 }
 assert.equal(createChampionBot('karma',30).devGear,undefined,'campaign bot has no dev build');
 assert.deepEqual(createDevBotGear('shen',1).gear,{});
 assert.deepEqual(createDevBotGear('shen',3).gear,{doran:true,boots:true});
}));
test('resets refill bots/player, level change adjusts real bot equipment rather than copying player HP',()=>withEngine((eng,s)=>{
 eng.selectDevUnit('karma');const e=spawn(eng,s,'shen');assert.equal(s.save.hpPotions,99);assert.equal(s.save.manaPotions,99);
 s.save.hpPotions=20;s.save.manaPotions=30;e.bot.hpPotions=1;
 eng.resetDevPlayerState();assert.equal(s.save.hpPotions,99);assert.equal(s.save.manaPotions,99);assert.equal(e.bot.hpPotions,99);
 eng.setDevConfig({level:3});assert.deepEqual(e.bot.devGear.gear,{doran:true,boots:true});assert.equal(e.maxHp,computeChampionStats(3,'shen').maxHp);
 eng.setDevConfig({level:30});assert.equal(e.bot.devGear.gear.doranHelmet,true);assert.equal(e.maxHp,computeChampionStats(30,'shen').maxHp+100);
}));
test('bot hits use actual omnivamp and skill bonus, including shield-absorbed damage',()=>withEngine((eng,s)=>{
 const e=spawn(eng,s,'yasuo');e.hp=e.maxHp-500;
 s.player.invulnTimer=0;s.yone.shield=80;
 const before=e.hp;const dealt=damageDevBotPlayer(s,e,200,'skill',e.name,'normal','physical',false);
 assert.ok(dealt!==null);assert.ok(e.hp>before);
 const yone=spawn(eng,s,'yone');s.player.invulnTimer=0;s.yone.shield=0;s.player.hp=s.player.maxHp;
 const skill=damageDevBotPlayer(s,yone,200,'skill',yone.name,'normal','physical',false);
 s.player.invulnTimer=0;s.yone.shield=0;s.player.hp=s.player.maxHp;
 const basic=damageDevBotPlayer(s,yone,200,'basic',yone.name,'normal','physical',false);
 assert.ok(skill!>basic!);
}));
test('Shen receives Doran shield and helmet resistance; hits accumulate and decay; boots grant CC reduction',()=>withEngine((eng,s)=>{
 const e=spawn(eng,s,'shen');assert.equal(botGearDefense(e,s.time),13);assert.equal(botCrowdControlScale(e),.775);
 e.hp=e.maxHp*.5;s.time=5;
 const hit=()=>damageEnemy(s,e,100,false,false,'test','skill','true',undefined,false,{allowRandomCrit:false,hitAudio:false});
 assert.equal(hit(),80);assert.equal(botGearDefense(e,s.time),13.5);
 s.time+=.5;hit();assert.equal(botGearDefense(e,s.time),14);s.time+=8;assert.equal(botGearDefense(e,s.time),13);
 const irelia=spawn(eng,s,'irelia');assert.ok(Math.abs(botJumpSpeedScale(irelia)**2-1.08)<1e-8);
}));
test('Karma ring restores after five seconds and MP potion ticks six times; cooldown item only reduces skill timer',()=>withEngine((eng,s)=>{
 const e=spawn(eng,s,'karma');e.resource.current=0;s.player.invulnTimer=0;
 damageDevBotPlayer(s,e,100,'skill',e.name,'normal','magic',false);assert.equal(e.bot.devGear.ringRemaining,5);
 tickBotManaGear(e,4.99,false);assert.equal(e.resource.current,0);
 tickBotManaGear(e,.01,false);assert.equal(e.resource.current,3);
 assert.equal(tickBotManaGear(e,.01,true).used,true);assert.equal(e.bot.devGear.mpPotions,98);
 const max=e.resource.max;for(let i=0;i<6;i++)tickBotManaGear(e,1,false);
 assert.ok(Math.abs(e.resource.current-(3+max*.1))<1e-6);
 e.bot.cooldowns.q=10;e.bot.cooldowns.basic=10;s.dev.panelOpen=true;
 updateChampionBot(s,e,e.bot,.95,true);assert.equal(e.bot.cooldowns.q,9);assert.equal(e.bot.cooldowns.basic,9.05);assert.equal(botSkillCooldownScale(e),.95);
}));
test('Dev player cap rejects buying over 99, can replenish after using one; campaign unaffected',()=>withEngine((eng,s)=>{
 eng.selectDevUnit('karma');const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});s.enemies=[];
 assert.equal(s.save.hpPotions,99);assert.equal(s.save.manaPotions,99);
 assert.equal(eng.buyPotion('hp').ok,false);assert.equal(eng.buyPotion('mp').ok,false);
 s.save.hpPotions=98;s.save.manaPotions=98;assert.equal(eng.buyPotion('hp').ok,true);assert.equal(eng.buyPotion('mp').ok,true);
 assert.equal(s.save.hpPotions,99);assert.equal(s.save.manaPotions,99);
}));
test('Dev bot equipment and potion counters render in enemy HUD; inventory pagination follows grid',()=>withEngine((eng,s)=>{
 spawn(eng,s,'karma');const hud=buildHudSnapshot(s);
 const html=renderToStaticMarkup(createElement(GameHud,{hud} as any));assert.match(html,/data-dev-bot-gear/);assert.match(html,/Giày Khai Sáng/);
 const inventory=renderToStaticMarkup(createElement(GameModals,{hud,gameState:'PLAYING',activeModal:'PLAYER_STATS'} as any));
 assert.ok(inventory.indexOf('data-bag-grid')<inventory.indexOf('data-bag-page'));assert.match(inventory,/justify-items-center/);assert.match(inventory,/grid w-full max-w-full grid-cols-4/);
}));

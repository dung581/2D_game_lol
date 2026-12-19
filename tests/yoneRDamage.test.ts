import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { computeOutgoingDamage } from '../src/game/systems/combat';
import { BOT_MOVES } from '../src/game/championBot';
import { YONE_MOVES } from '../src/game/yone';
import { CHAMPION_BASE_STATS } from '../src/game/worldData';

test('Dev Yone player R deals 296 on the dummy and 269 to an unshielded level 30 Yasuo', () => {
 const previousWindow=(globalThis as any).window, previousImage=(globalThis as any).Image;
 const muted=soundFX.isMuted(), noop=()=>{};
 const canvas={clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class {}});
 soundFX.setMuted(true);
 try {
  for(const [kind,shield,expected] of [['dummy',false,296],['yasuo_bot',false,269],['yasuo_bot',true,202]] as const){
   const engine:any=new YasuoGameEngine(canvas as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
   try {
    engine.startDevMode();engine.selectDevUnit('yone');engine.selectDevUnit(kind);
    engine.setDevConfig({level:30,enemyAiActive:false,noCooldown:false,godMode:false});engine.setDevPanelOpen(false);
    const state=engine.state,target=state.enemies[0];
    target.x=state.player.x+95;
    if(target.bot) target.bot.passiveCd=shield?0:5;
    const hpBefore=(target.isDummy?target.dummyHealth:target).hp;
    engine.clearDevLogs();engine.triggerSkillFromUi('R');
    for(let i=0;i<156;i++)engine.update(1/120);
    const hits=state.dev.damageLogs.filter((v:any)=>v.sourceName.includes('R Đoạt Mệnh'));
    assert.equal(hits.length,1);
    assert.equal(hits[0].finalDamage,expected);
    const physical=Math.ceil(expected/2), magic=Math.floor(expected/2);
    assert.deepEqual(hits[0].damageSplit,{physical,magic});
    assert.match(hits[0].note,/Chí mạng/);
    const damageTexts=state.floatingTexts.filter((v:any)=>v.category==='damage');
    assert.deepEqual(damageTexts.map((v:any)=>[v.text,v.color,v.critical]), [
      [String(physical),'#ffffff',true], [String(magic),'#5ab9ff',true],
    ]);
    if (shield) assert.match(hits[0].note, /Khiên chặn 67/);
    assert.equal(hpBefore-(target.isDummy?target.dummyHealth:target).hp,expected);
   } finally {engine.destroy();}
  }
 } finally {soundFX.setMuted(muted);Object.assign(globalThis,{window:previousWindow,Image:previousImage});}
});

test('mixed Yone R keeps the old one-hit magic budget even when armor and magic resist differ', () => {
 const stats = CHAMPION_BASE_STATS as { armor: number; magicResist: number };
 const original = { armor: stats.armor, magicResist: stats.magicResist };
 try {
  stats.armor = 200;
  stats.magicResist = 35;
  for (const [shield,passiveCd] of [[0, 1], [0, 0], [85, 1], [1000, 1]]) {
   const input = { rawDamage: 147 * YONE_MOVES.r.strike.multiplier, forceCrit: true, hitType: 'skill' as const, armorPenActive: false,
     bot: { champion: 'yasuo' as const, level: 30, passiveCd, shield, maxHp: 2240 }, randomValue: 0.99 };
   const before=computeOutgoingDamage({ ...input, kind: 'magic' });
   const after=computeOutgoingDamage({ ...input, splitPhysicalMagic: true });
   assert.equal(after.finalDamage,before.finalDamage);
   assert.equal(after.shieldAbsorbed,before.shieldAbsorbed);
   assert.equal(after.passiveTriggered,before.passiveTriggered);
   assert.equal(after.isCrit,true);
   assert.ok(after.damageSplit);
   assert.equal(after.damageSplit.physical+after.damageSplit.magic,before.finalDamage);
   assert.ok(Math.abs(after.damageSplit.physical-after.damageSplit.magic)<=1);
  }
 } finally { Object.assign(stats,original); }
});

test('Yone uses the same R damage nerf for player and bot without changing recovery', () => {
 assert.equal(YONE_MOVES.r.strike.multiplier, 2.35 * 0.66);
 assert.equal(BOT_MOVES.yone.r?.power, 1.85 * 0.66);
 assert.equal(BOT_MOVES.yone.r?.cooldown, 14);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { BOT_MOVES } from '../src/game/championBot';

test('Q3 balance changes only tornado and Yone dash damage in Dev', () => {
 const prevWindow=(globalThis as any).window, prevImage=(globalThis as any).Image;
 const muted=soundFX.isMuted(), noop=()=>{};
 const canvas={clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class {}});
 soundFX.setMuted(true);
 try {
  for(const [ch,expected] of [['yasuo',258],['yone',287]] as const){
   const e:any=new YasuoGameEngine(canvas as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
   try {
    e.startDevMode();e.selectDevUnit(ch);e.selectDevUnit('dummy');
    e.setDevConfig({level:30,enemyAiActive:false,noCooldown:false,godMode:false});e.setDevPanelOpen(false);
    const s=e.state,target=s.enemies[0];
    assert.equal(s.player.maxCdR,14);
    target.x=s.player.x+95;
    s.player.qStacks=2;s.player.qStackTimer=8;
    const before=target.dummyHealth.hp;
    e.clearDevLogs();e.triggerSkillFromUi('Q');
    for(let i=0;i<90;i++)e.update(1/120);
    const hits=s.dev.damageLogs.filter((v:any)=>v.sourceName.includes('Q3'));
    assert.equal(hits.length,1);
    assert.equal(hits[0].finalDamage,expected);
    assert.equal(before-target.dummyHealth.hp,expected);
   } finally {e.destroy();}
  }
  assert.equal(BOT_MOVES.yasuo.q3!.power,1.45);
  assert.equal(BOT_MOVES.yasuo.eq3!.power,1.60);
  assert.equal(BOT_MOVES.yone.q3!.power,1.39);
  assert.equal(BOT_MOVES.yasuo.r!.cooldown,14);
  assert.equal(BOT_MOVES.yone.r!.cooldown,14);
 } finally {soundFX.setMuted(muted);Object.assign(globalThis,{window:prevWindow,Image:prevImage});}
});

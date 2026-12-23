import assert from 'node:assert/strict';
import {test} from 'node:test';
import {drawBridgeAllies,drawPlayableIonianChampion} from '../src/game/systems/ioniaAlliesRenderer';
import {createInitialAllyChampionState} from '../src/game/champions/ioniaAlliesCombat';
import {makeKarmaEShieldVisual} from '../src/game/champions/karmaShield';
import {createBridgeAllies} from '../src/game/systems/bridgeEncounter';
import {KARMA_E_SHIELD_SRC} from '../src/game/systems/karmaEShieldVisual';
import {createWindBridge,windBridgeEffectOffset,windBridgeBodyOffset} from '../src/game/systems/windBridge';
import {REGIONS} from '../src/game/worldData';

test('Karma W and Mantra W use projected target ends, E shield on bridge player follows the feet',()=>{
  const saved=globalThis.Image;
  globalThis.Image=class {complete=true;naturalWidth=2048;naturalHeight=430;src='';} as any;
  try {
    const events:any[][]=[];const data={globalAlpha:1};
    const ctx=new Proxy(data,{get(obj,key){return key in obj?(obj as any)[key]:(...args:any[])=>{events.push([key,...args]);return {addColorStop(){},width:50};};}}) as unknown as CanvasRenderingContext2D;
    const deck=REGIONS.ionia_bridge.platforms.find(p=>p.style==='bridge')!;
    const bridge=createWindBridge(deck,52),center=deck.x+deck.w/2;
    const p={x:center-220,y:deck.y-74,w:34,h:74,onGround:true,vx:0,vy:0,facing:1 as const,hitFlashTimer:0,defeatTimer:0};
    const e={uid:42,x:center-40,y:deck.y-94,w:50,h:94,onGround:true,hp:1000,maxHp:1000,dead:false};
    const cx=p.x+p.w/2,ex=e.x+e.w/2,ey=e.y+e.h/2;
    const ownOffset=windBridgeBodyOffset(bridge,p),targetOffset=windBridgeBodyOffset(bridge,e);
    const rel=(x:number,y:number)=>windBridgeEffectOffset(bridge,x,y)-ownOffset;
    const state=createInitialAllyChampionState();
    state.beamEffect={x1:cx,y1:p.y+30,x2:ex,y2:ey,life:1,maxLife:1,color:'#34d399'};
    drawPlayableIonianChampion(ctx,'karma',p,state,0,1,[e as any],undefined,false,rel);
    assert.ok(events.some(v=>v[0]==='moveTo'&&v[1]===cx&&v[2]===p.y+p.h*.45));
    assert.ok(events.some(v=>v[0]==='lineTo'&&v[1]===ex&&Math.abs(v[2]-(ey+targetOffset-ownOffset))<1e-9));
    events.length=0;
    state.beamEffect=null;state.karmaMantraTether={uids:[e.uid],remaining:1,ticks:0,magicPower:20,critical:false};
    drawPlayableIonianChampion(ctx,'karma',p,state,0,1,[e as any],undefined,false,rel);
    assert.ok(events.some(v=>v[0]==='lineTo'&&v[1]===ex&&Math.abs(v[2]-(ey+targetOffset-ownOffset))<1e-9));
    const allies=createBridgeAllies(center,deck.y,0);
    for(const a of Object.values(allies)){a.defeated=true;a.hp=0;}
    const fight={enemy:e,opened:true,startAt:0,guardHp:80,guardUntil:12,guardSource:'karma',playerKarmaShieldAt:10,allies,ireliaAt:-Infinity,shenAt:-Infinity,karmaAt:-Infinity,introX:center} as any;
    events.length=0;
    drawBridgeAllies(ctx,fight,10.2,center-500,1000,p,deck.y,x=>windBridgeEffectOffset(bridge,x,deck.y));
    const shield=events.find(v=>v[0]==='drawImage'&&v[1].src===KARMA_E_SHIELD_SRC);
    assert.ok(shield);
    assert.ok(Math.abs(shield[7]-(deck.y+ownOffset-88*1.2+4))<1e-9);
    assert.equal(windBridgeEffectOffset(bridge,center,deck.y-220),0,'an anchor high above the deck does not snap to it');
    assert.equal(windBridgeEffectOffset(bridge,deck.x-80,deck.y),0);
  }finally{globalThis.Image=saved;}
});

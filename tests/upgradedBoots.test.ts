import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameModals} from '../src/components/GameModals';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS,getChampionMoveSpeed} from '../src/game/worldData';
import {IONIA_GEAR,UPGRADED_BOOTS,equippedGearInSlot,gearPurchasePrice,ioniaGearBonus,getGearDescription} from '../src/game/systems/ioniaGear';
import {bootOmnivamp,bootSkillDamageScale,grantBootKill,skillCooldownScale,crowdControlScale,jumpSpeedScale,deathGoldScale} from '../src/game/systems/bootEffects';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {shopBuyPrice,shopSellPrice} from '../src/game/systems/shopResale';
import {damageEnemy} from '../src/game/systems/combat';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';
import {handleEnemyDeath} from '../src/game/systems/quests';
import {recordDeathGold,deathGoldPercent} from '../src/game/systems/deathGold';

function withEngine(fn:(eng:any,s:any)=>void){
 const before={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{eng.startDevMode();const s=eng.state;s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;fn(eng,s);}finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
}
function atHayun(s:any){
 const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_hayun')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
}
test('all five use shared boots slot, full value 1400, upgrade 1000, Lv10',()=>{
 for(const id of UPGRADED_BOOTS){
  assert.equal(IONIA_GEAR[id].slot,'boots');assert.equal(IONIA_GEAR[id].minLevel,10);
  assert.equal(shopBuyPrice(id,{}),1400);assert.equal(shopBuyPrice(id,{ioniaGearStored:{boots:true}}),1000);
  assert.equal(shopSellPrice(id),466);assert.match(getGearDescription(id),/Nâng từ Giày thường/);
  assert.equal(getChampionMoveSpeed('yasuo',{[id]:true}),getChampionMoveSpeed('yasuo')+(id==='bootsSilver'?30:25));
 }
});
test('upgrade consumes one base boot, rejects insufficient money and low level; direct purchase and switch keep old upgraded boot',()=>withEngine((eng,s)=>{
 atHayun(s);s.save.level=9;s.save.gold=2000;s.save.ioniaGear={boots:true,doran:true};s.save.ioniaGearStored={};
 assert.equal(eng.buyIoniaGear('bootsGlutton').ok,false);
 s.save.level=10;s.save.gold=999;assert.equal(eng.buyIoniaGear('bootsGlutton').ok,false);assert.equal(s.save.gold,999);
 s.save.gold=1000;assert.equal(eng.buyIoniaGear('bootsGlutton').ok,true);assert.equal(s.save.gold,0);
 assert.equal(!!s.save.ioniaGear.boots,false);assert.equal(!!s.save.ioniaGearStored.boots,false);assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),'doran');
 s.save.gold=1399;assert.equal(eng.buyIoniaGear('bootsSilver').ok,false);
 s.save.gold=1400;assert.equal(eng.buyIoniaGear('bootsSilver').ok,true);assert.equal(s.save.gold,0);assert.equal(s.save.ioniaGearStored.bootsGlutton,true);
 assert.equal(eng.sellShopItem('bootsSilver',1).ok,true);assert.equal(s.save.gold,466);
 assert.equal(eng.actOnBag('bootsGlutton','equip').ok,true);assert.equal(equippedGearInSlot(s.save.ioniaGear,'boots'),'bootsGlutton');
}));
test('stored normal boots can upgrade without consuming equipped alternative',()=>withEngine((eng,s)=>{
 atHayun(s);s.save.level=10;s.save.gold=1000;s.save.ioniaGear={bootsSilver:true};s.save.ioniaGearStored={boots:true};
 assert.equal(eng.buyIoniaGear('bootsInsight').ok,true);
 assert.equal(s.save.gold,0);assert.equal(s.save.ioniaGearStored.bootsSilver,true);assert.equal(s.save.ioniaGearStored.boots,false);
}));
test('Glutton +3% with starter, +2% temporary on real kill including Dev, expiry and no stacking',()=>withEngine((eng,s)=>{
 s.save.ioniaGear={bootsGlutton:true,doranBlade:true};s.player.hp=200;s.player.maxHp=1000;s.time=5;
 assert.equal(ioniaGearBonus(s.save.ioniaGear).omnivamp,.055);
 spawnEnemyFromTemplate(s,-1,'spirit_wisp',300,REGIONS.ionia_village.groundY,200,400);const e=s.enemies.at(-1);
 handleEnemyDeath(s,e);assert.equal(bootOmnivamp(s),.02);assert.equal(buildHudSnapshot(s).bootBuff?.id,'bootsGlutton');
 s.time=6;grantBootKill(s,false);assert.equal(bootOmnivamp(s),.02);assert.equal(s.bootProc.until,8.5);
 assert.equal(buildHudSnapshot(s).omnivamp,.075);s.time=8.5;assert.equal(bootOmnivamp(s),0);
 s.save.ioniaGear={bootsSilver:true};assert.equal(bootOmnivamp(s),0);
}));
test('Immortal +5% units and +6% bosses, 2%/4% kill bonus, expires and never stacks',()=>withEngine((eng,s)=>{
 s.save.ioniaGear={bootsImmortal:true};s.time=10;
 assert.equal(bootSkillDamageScale(s,false),1.05);assert.equal(bootSkillDamageScale(s,true),1.06);
 grantBootKill(s,true);assert.equal(bootSkillDamageScale(s,true),1.1);
 grantBootKill(s,false);assert.equal(bootSkillDamageScale(s,false),1.09);
 s.time=12.5;assert.equal(bootSkillDamageScale(s,false),1.05);
 // real outgoing damage, same enemy and no random crit
 spawnEnemyFromTemplate(s,-1,'dummy',300,REGIONS.ionia_village.groundY,200,400);const e=s.enemies.at(-1);
 const dmg=(hit:'skill'|'basic')=>damageEnemy(s,e,100,false,false,'test',hit,'physical',undefined,false,{allowRandomCrit:false,hitAudio:false});
 assert.equal(dmg('skill'),105);assert.equal(dmg('basic'),100);
}));
test('Insight cooldown HUD and engine tick agree, only skill cooldowns scale',()=>withEngine((eng,s)=>{
 s.save.ioniaGear={bootsInsight:true};s.player.cdQ=10;s.player.maxCdQ=10;s.player.hpPotionCooldown=10;
 assert.equal(skillCooldownScale(s.save.ioniaGear),.95);assert.equal(buildHudSnapshot(s).cdQ,9.5);
 eng.updateCooldowns(.95);assert.equal(s.player.cdQ,9);assert.equal(s.player.hpPotionCooldown,9.05);
 assert.equal(deathGoldScale(s.save.ioniaGear),.95);
}));
test('Silver jump height and Agility CC duration multipliers are independent',()=>{
 assert.equal(crowdControlScale({bootsAgility:true}),.775);
 assert.equal(crowdControlScale({bootsSilver:true}),1);
 assert.ok(Math.abs(jumpSpeedScale({bootsSilver:true})**2-1.08)<1e-10);
 assert.equal(jumpSpeedScale({bootsAgility:true}),1);
});
test('Insight reduces actual death pouch by 5% of normal lost gold',()=>withEngine((eng,s)=>{
 s.dev.isDevMode=false;s.save.ioniaGear={bootsInsight:true};s.save.gold=10000;s.save.level=10;atHayun(s);
 recordDeathGold(s);
 const expected=Math.floor(10000*deathGoldPercent(10)/100*.95);
 assert.equal(s.save.deathGoldPouch.amount,expected);assert.equal(s.save.gold,10000-expected);
}));

test('Hayun renders every upgrade, dims unavailable offers and exposes upgrade recipe in tooltip',()=>withEngine((eng,s)=>{
 atHayun(s);s.save.level=10;s.save.gold=999;s.save.ioniaGear={boots:true};
 const render=()=>renderToStaticMarkup(createElement(GameModals,{hud:buildHudSnapshot(s),gameState:'PLAYING',activeModal:'NPC_HAYUN'} as any));
 const html=render();
 for(const id of UPGRADED_BOOTS)assert.match(html,new RegExp('data-shop-item="'+id+'"[^>]*data-unavailable="true"'));
 assert.match(html,/Nâng từ Giày thường: 1.000 vàng/);
 s.save.gold=1000;assert.doesNotMatch(render(),/data-shop-item="bootsGlutton"[^>]*data-unavailable/);
 s.save.ioniaGear={};assert.match(render(),/data-shop-item="bootsGlutton"[^>]*1400 vàng[^>]*data-unavailable="true"/);
 s.save.gold=1400;assert.doesNotMatch(render(),/data-shop-item="bootsGlutton"[^>]*data-unavailable/);
}));

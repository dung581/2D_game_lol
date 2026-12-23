import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {BAG_PAGE_SIZE,BAG_PAGE_COUNT,bagPageSlots,PlayerInventory} from '../src/components/PlayerInventory';
import {IONIA_EQUIPMENT_CAPACITY,IONIA_GEAR_IDS,equipmentDisplaySlots,normalizeIoniaGearLoadout,equippedGearCount,equipIoniaGear} from '../src/game/systems/ioniaGear';
import type {HudSnapshot,PlayerSaveData} from '../src/game/types';

test('six equipment slots include boots and respect starter/T2 exclusivity without losing stored gear',()=>{
 const save={ioniaGear:Object.fromEntries(IONIA_GEAR_IDS.map(id=>[id,true]))} as PlayerSaveData;
 normalizeIoniaGearLoadout(save);
 assert.equal(IONIA_EQUIPMENT_CAPACITY,6);
 assert.equal(equipmentDisplaySlots(save.ioniaGear).length,6);
 assert.equal(equippedGearCount(save.ioniaGear),3);
 assert.equal(Object.values(save.ioniaGearStored??{}).filter(Boolean).length,IONIA_GEAR_IDS.length-3);
 const before=equippedGearCount(save.ioniaGear);
 equipIoniaGear(save,'bootsSilver');assert.equal(equippedGearCount(save.ioniaGear),before);
 assert.equal(save.ioniaGear?.bootsSilver,true);assert.equal(save.ioniaGearStored?.boots,true);
});

test('bag has exactly two distinct 64-slot pages with no overlap and pads empty cells',()=>{
 const input=Array.from({length:128},(_,i)=>i+1);
 assert.equal(BAG_PAGE_SIZE,64);assert.equal(BAG_PAGE_COUNT,2);
 assert.deepEqual(bagPageSlots(input,0),input.slice(0,64));
 assert.deepEqual(bagPageSlots(input,1),input.slice(64));
 assert.equal(bagPageSlots(['hp'],0).length,64);
 assert.equal(bagPageSlots(['hp'],1).filter(Boolean).length,0);
});

test('inventory markup shows six equipment squares, 64 bag squares, two page buttons and all owned types',()=>{
 const hud={gold:99,level:10,champion:'yasuo',hpPotions:99,manaPotions:99,trialCards:1,firstPotionGranted:true,hpPotionHealPercent:8,manaPotionHealPercent:10,ioniaGear:{doran:true,bootsSilver:true,scythe:true},ioniaGearStored:Object.fromEntries(IONIA_GEAR_IDS.filter(i=>!['doran','bootsSilver','scythe'].includes(i)).map(id=>[id,true]))} as unknown as HudSnapshot;
 const html=renderToStaticMarkup(createElement(PlayerInventory,{hud,left:null}));
 assert.equal((html.match(/data-equipment-slot=/g)||[]).length,6);
 assert.equal((html.match(/data-bag-slot=/g)||[]).length,64);
 assert.equal((html.match(/data-bag-page=/g)||[]).length,2);
 assert.match(html,/data-equipment-count=""[^>]*>3\/6/);
 assert.match(html,/Giày Bạc, đang trang bị/);
 assert.match(html,/Giày Bất Tử/);
 assert.match(html,/Bình máu Poro/);
});

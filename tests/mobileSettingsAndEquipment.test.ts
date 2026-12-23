import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameModals} from '../src/components/GameModals';
import {equipmentDisplaySlots,equippedGearCount} from '../src/game/systems/ioniaGear';
import type {HudSnapshot} from '../src/game/types';
test('settings uses definite viewport-clamped height, fixed tabs and independently scrolling panel',()=>{
 const html=renderToStaticMarkup(createElement(GameModals,{gameState:'PLAYING',activeModal:'AUDIO'} as any));
 assert.match(html,/h-\[min\(32rem,calc\(100dvh_-_1.5rem\)\)\]/);
 assert.match(html,/min-h-0 flex-1 overflow-y-auto overscroll-contain/);
 for(const id of ['audio','combat','controls'])assert.match(html,new RegExp('id="settings-panel-'+id+'"'));
 assert.match(html,/aria-label="Âm lượng game"/);assert.match(html,/aria-label="Hiệu ứng \(SFX\)"/);assert.match(html,/aria-label="Giọng tướng"/);
});
test('five general equipment cells and reserved final footwear cell, regardless of equipped categories',()=>{
 assert.deepEqual(equipmentDisplaySlots({bootsSilver:true,doran:true,doranHelmet:true}),['starter','advanced',undefined,undefined,undefined,'boots']);
 assert.deepEqual(equipmentDisplaySlots({bootsSilver:true}),[undefined,undefined,undefined,undefined,undefined,'boots']);
 assert.equal(equippedGearCount({doran:true,doranBlade:true,bootsSilver:true}),2);
 const hud={gold:99,level:30,champion:'yasuo',hpPotions:99,manaPotions:0,trialCards:0,firstPotionGranted:true,hpPotionHealPercent:8,manaPotionHealPercent:10,ioniaGear:{doran:true,bootsSilver:true,doranHelmet:true},maxHp:2240,hp:2240,attackDamage:147,magicPower:147,armor:49,magicResist:49,attackSpeed:1.32,moveSpeed:345} as unknown as HudSnapshot;
 const html=renderToStaticMarkup(createElement(GameModals,{hud,gameState:'PLAYING',activeModal:'PLAYER_STATS'} as any));
 assert.match(html,/data-champion-icon-stats/);
 assert.match(html,/data-stat-value[^>]*text-\[11px\]/);
 assert.equal((html.match(/data-equipment-slot=/g)||[]).length,6);
 assert.ok(html.indexOf('data-equipment-slot="boots"')>html.lastIndexOf('data-equipment-slot="empty"'));
 assert.doesNotMatch(html,/>Starter · 1 ô</);
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameModals} from '../src/components/GameModals';
import {PlayerInventory} from '../src/components/PlayerInventory';
import {describeItem,itemPriceLabel,itemTooltipPosition} from '../src/components/ItemTooltip';
import type {HudSnapshot} from '../src/game/types';

const hud={gold:1300,level:10,champion:'yasuo',hpPotions:3,manaPotions:2,trialCards:0,firstPotionGranted:true,hpPotionHealPercent:13,manaPotionHealPercent:14,shopPurchased:{hp:1,mp:2},shopPurchasedPrices:{hp:{85:1},mp:{80:2}},ioniaGear:{darkSeal:true},darkSealStacks:11,ioniaGearStored:{scythe:true}} as unknown as HudSnapshot;

test('Every shop buy icon has full tooltip text with current price and actual requirements',()=>{
 const html=renderToStaticMarkup(createElement(GameModals,{hud,gameState:'PLAYING',activeModal:'NPC_MERCHANT'} as any));
 for(const id of ['hp','mp','doranRing','darkSeal'])assert.match(html,new RegExp('data-item-tooltip="'+id+'"'));
 assert.match(html,/Hồi 13% HP tối đa/);assert.match(html,/Giá mua: 85 vàng/);
 assert.match(html,/Hồi 14% MP tối đa/);assert.match(html,/Giá mua: 80 vàng/);
 assert.match(html,/Yêu cầu Lv10/);assert.match(html,/Giá mua: 650 vàng/);
 assert.match(html,/aria-describedby=/);
});
test('Bag and equipped icons show actual sale value, live stats and stack bonus',()=>{
 const html=renderToStaticMarkup(createElement(PlayerInventory,{hud,left:null}));
 for(const id of ['hp','mp','scythe','darkSeal'])assert.match(html,new RegExp('data-item-tooltip="'+id+'"'));
 assert.match(html,/Đang trang bị/);assert.match(html,/5,5\/30 SMPT/);
 assert.match(html,/Giá bán: 216 vàng/);assert.match(html,/Giá bán: 28 vàng/);
 assert.match(html,/Giá bán: 26 vàng/);
 assert.match(describeItem('darkSeal',hud),/5,5\/30 SMPT/);
 assert.equal(itemPriceLabel('sell',11,51),'Giá bán: 11–51 vàng/món');
});
test('Tooltip layout stays within narrow viewport and flips above/below the anchor',()=>{
 const a={left:4,right:44,top:12,bottom:52};
 assert.deepEqual(itemTooltipPosition(a,320,640,240,120),{left:8,top:60});
 const b={left:280,right:320,top:560,bottom:600};
 assert.deepEqual(itemTooltipPosition(b,320,640,240,120),{left:72,top:432});
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameModals} from '../src/components/GameModals';
import {CHAMPION_STAT_ICONS} from '../src/game/worldData';
import type {HudSnapshot} from '../src/game/types';
test('lifesteal, spell vamp and omnivamp share the supplied transparent PNG',()=>{
 const icon=CHAMPION_STAT_ICONS.omnivamp;
 assert.equal(CHAMPION_STAT_ICONS.lifesteal,icon);
 assert.equal(CHAMPION_STAT_ICONS.spellVamp,icon);
 const data=readFileSync(new URL('../public'+icon,import.meta.url));
 assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(data.readUInt32BE(16),72);assert.equal(data.readUInt32BE(20),72);
});
test('avatar uses the shared icon and preserves the omnivamp percentage',()=>{
 const hud={gold:99,level:10,champion:'yasuo',hpPotions:0,manaPotions:0,trialCards:0,firstPotionGranted:true,hpPotionHealPercent:8,manaPotionHealPercent:10,ioniaGear:{},maxHp:1000,hp:1000,attackDamage:90,magicPower:90,armor:30,magicResist:30,attackSpeed:1.2,moveSpeed:320,omnivamp:.025} as unknown as HudSnapshot;
 const html=renderToStaticMarkup(createElement(GameModals,{hud,gameState:'PLAYING',activeModal:'PLAYER_STATS'} as any));
 assert.match(html,/aria-label="Hút máu toàn phần"[^>]*><img src="\/assets\/stat-icons\/lifesteal.png"/);
 assert.match(html,/>2,5%<\/span>/);
});

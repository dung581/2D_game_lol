import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YONE_MOVES, YONE_R_DASH } from '../src/game/yone';
import { BOT_MOVES, chooseBotMove, createChampionBot } from '../src/game/championBot';
import { yoneRReachesBody } from '../src/game/systems/attackGeometry';
test('Yone R gains about 7% strike range and dash distance in shared player/bot settings',()=>{
 const r=YONE_MOVES.r.strike;
 assert.equal(r.reach,417);
 assert.equal(YONE_R_DASH.distance,381);
 assert.equal(BOT_MOVES.yone.r?.reach,r.reach);
 assert.equal(BOT_MOVES.yone.r?.dash?.distance,YONE_R_DASH.distance);
 assert.ok(yoneRReachesBody({x:405,y:80,w:30,h:50},0,100,1,r.reach,r.height));
 assert.equal(yoneRReachesBody({x:418,y:80,w:30,h:50},0,100,1,r.reach,r.height),false);
 const bot=createChampionBot('yone',30);
 const sense={distance:340,height:10,opponentAirborne:true,opponentKnockedUp:true,opponentAttacking:false,opponentInvuln:0,projectileInbound:false,executeReady:false,healthRatio:1};
 assert.equal(chooseBotMove(bot,sense),'r');
 assert.notEqual(chooseBotMove(bot,{...sense,distance:349}),'r');
});

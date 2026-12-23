import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {duel,baseline,STYLES,CHAMPS,probeTerrain} from '../scripts/selfplay-arena';
test('offline self-play is deterministic and records real game combat without player telemetry',()=>{
 const a=duel('karma','yasuo',STYLES[2],baseline('yasuo'),733),b=duel('karma','yasuo',STYLES[2],baseline('yasuo'),733);
 assert.deepEqual(a,b);
 assert.ok(a.frames.length>2);
 assert.ok(a.events.some(e=>e.side==='challenger'&&e.accepted===true));
 assert.ok(a.events.some(e=>e.side==='defender'));
 for(const r of ['api/bot-replays.ts','src/game/training/replayTransport.ts','src/server/replayGuard.ts','scripts/setup-training-drive.mjs'])assert.equal(existsSync(r),false);
 assert.doesNotMatch(readFileSync('src/game/engine.ts','utf8'),/BehaviorRecorder|queueTrainingReplay/);
});
for(const c of CHAMPS)test('offline terrain report for '+c,()=>{
 const results=probeTerrain(c,baseline(c)); assert.equal(results.length,4);
 assert.ok(results.every(r=>r.pass),JSON.stringify(results));
});

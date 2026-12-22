import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hayunIdlePose,sampleHayunIdleBands,HAYUN_IDLE_FRAMES,HAYUN_IDLE_FPS,drawHayunIdle} from '../src/game/systems/hayunIdle';
test('Hayun idle cycles six poses with a grounded foot anchor and no cropped source strips',()=>{
 const width=398/420*97,height=97,period=HAYUN_IDLE_FRAMES/HAYUN_IDLE_FPS;
 const a=sampleHayunIdleBands(width,height,420,0),b=sampleHayunIdleBands(width,height,420,.47);
 assert.notDeepEqual(a,b);
 assert.equal(a.at(-1)!.y+a.at(-1)!.h,0);
 assert.equal(b.at(-1)!.y+b.at(-1)!.h,0);
 assert.equal(b.at(-1)!.x,-width/2);
 assert.equal(b.reduce((s,r)=>s+r.sh,0),420);
 for(let i=1;i<b.length;i++)assert.ok(Math.abs(b[i-1].y+b[i-1].h-b[i].y)<1e-8);
 assert.equal(hayunIdlePose(period+.001).frame,0);
});
test('Hayun idle draws original sprite and a restrained lantern glow without moving its NPC position',()=>{
 let strips=0,glows=0,save=0;
 const ctx={drawImage:()=>strips++,save:()=>save++,restore:()=>save--,createRadialGradient:()=>({addColorStop(){}}),fillRect:()=>glows++} as unknown as CanvasRenderingContext2D;
 drawHayunIdle(ctx,{naturalWidth:398,naturalHeight:420} as HTMLImageElement,97,.31);
 assert.equal(strips,20);assert.equal(glows,1);assert.equal(save,0);
});

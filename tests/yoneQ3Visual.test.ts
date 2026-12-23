import {spriteImageHeader} from './helpers/spriteImageHeader';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {YONE_Q3_FORWARD_WIND_SRC,yoneQ3WindFrame,drawYoneQ3ForwardWind} from '../src/game/systems/yoneQ3Visual';
import {YONE_Q3_DASH,YONE_COOLDOWNS,YONE_MOVES} from '../src/game/yone';
import {BOT_MOVES} from '../src/game/championBot';
test('Yone uses the supplied 4x2 wind atlas, all eight frames during dash, mirrored in both directions',()=>{
 const bytes=readFileSync('public'+YONE_Q3_FORWARD_WIND_SRC);
 const image=spriteImageHeader(bytes);
 assert.equal(image.width,1774);assert.equal(image.height,887);assert.equal(image.format,'webp');assert.ok(image.alpha);
 const {start,end}=YONE_Q3_DASH;
 for(let i=0;i<8;i++){const f=yoneQ3WindFrame(start+(i+.5)/8*(end-start),1774,887);assert.equal(f?.frame,i);assert.ok(f!.sx+f!.sw<=1774&&f!.sy+f!.sh<=887);}
 assert.equal(yoneQ3WindFrame(0,1774,887),undefined);
 assert.equal(yoneQ3WindFrame(end,1774,887),undefined);
 const scales:number[][]=[],draws:number[][]=[];
 const ctx={save(){},restore(){},translate(){},scale(...v:number[]){scales.push(v);},drawImage(_img:unknown,...v:number[]){draws.push(v);}} as unknown as CanvasRenderingContext2D;
 const img={naturalWidth:1774,naturalHeight:887} as HTMLImageElement;
 for(const facing of [1,-1] as const)drawYoneQ3ForwardWind(ctx,img,{x:100,y:100,w:42,h:64},facing,start+.12);
 assert.deepEqual(scales,[[1,1],[-1,1]]);assert.equal(draws.length,2);assert.ok(draws[0][4]>0);assert.ok(Math.abs(draws[0][6]/draws[0][7]-1.1)<1e-9);
 assert.equal(YONE_Q3_DASH.distance,182);assert.equal(YONE_MOVES.q3.strike.reach,248);assert.equal(BOT_MOVES.yone.q3?.reach,248);
 assert.equal(YONE_COOLDOWNS.W,6);assert.equal(BOT_MOVES.yone.w?.cooldown,6);
});

test('red Q3 aurora makes a slow full orbit around the character with front/back depth',async()=>{
 const {sampleYoneAuroraOrbit,YONE_AURORA_ORBIT_SECONDS}=await import('../src/game/systems/karmaRGroundVisual');
 assert.equal(YONE_AURORA_ORBIT_SECONDS,5);
 const left=sampleYoneAuroraOrbit(0,.5),front=sampleYoneAuroraOrbit(1.25,.5),back=sampleYoneAuroraOrbit(3.75,.5);
 assert.ok(Math.abs(left.x-.4)<1e-6);
 assert.ok(Math.abs(front.x)<1e-6&&front.front);
 assert.equal(back.front,false);
 assert.ok(Math.abs(sampleYoneAuroraOrbit(5,.5).x-left.x)<1e-6);
});

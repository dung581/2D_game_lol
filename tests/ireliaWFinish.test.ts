import assert from 'node:assert/strict';
import test from 'node:test';
import { IRELIA_BLADE_AXES } from '../src/game/systems/ireliaBlades';
import { IRELIA_W_FINISH_DURATION, IRELIA_W_STRIKE_DURATION, ireliaWFinishBodyIndex, ireliaWFinishCurve, sampleIreliaWFinish } from '../src/game/systems/ireliaWFinish';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('all four W blades follow the same curved path at constant spacing and tilt across its tangent', () => {
  for (const facing of [1,-1] as const) {
    const fx = { at:2, facing, origin:{x:0,y:88}, aim:{x:110*facing,y:44}, turns:.55 };
    const at=(p:number)=>sampleIreliaWFinish(fx,2+IRELIA_W_STRIKE_DURATION*p,88)!;
    const start=at(.26), middle=at(.61), end=at(.93);
    assert.deepEqual(start.map(b=>b.id),[0,1,2,3]);
    assert.ok(start.every(b=>b.x<0&&b.y<0));
    assert.ok(end.every(b=>b.x>0&&b.y>0));
    for (const row of [start,middle,end]) row.forEach((b,i)=>{
      const point=ireliaWFinishCurve(b.distance);
      close(b.x,point.x);close(b.y,point.y);
      close(Math.cos(b.turn+IRELIA_BLADE_AXES[i]),Math.cos(point.heading+Math.PI/2));
      close(Math.sin(b.turn+IRELIA_BLADE_AXES[i]),Math.sin(point.heading+Math.PI/2));
      if(i) close(row[i-1].distance-b.distance,.078);
    });
    assert.ok(Math.abs(start[0].heading-end[0].heading)>.4);
    assert.equal(end[0].alpha,1);
    assert.equal(sampleIreliaWFinish(fx,2+IRELIA_W_FINISH_DURATION+.001,88),undefined);
  }
});

test('W body uses planted wind-up, slash and recovery poses, not the airborne attack frame', () => {
  const fx={at:1,facing:1 as const,origin:{x:0,y:88},aim:{x:90,y:42},turns:0};
  const phases=[.05,.2,.40,.59,.73,.84,.95];
  assert.deepEqual(phases.map(p=>ireliaWFinishBodyIndex(fx,1+p*IRELIA_W_STRIKE_DURATION)),[0,2,3,4,5,6,7]);
  assert.equal(ireliaWFinishBodyIndex(fx,1.27),undefined);
});

test('the four blades loop over the far side and fade only as they reach Irelia again', () => {
  for (const facing of [1,-1] as const) {
    const fx={at:0,facing,origin:{x:0,y:88},aim:{x:100*facing,y:44},turns:.55};
    const home={x:-facing*20,y:88};
    const turn=sampleIreliaWFinish(fx,.33,88,home)!;
    const back=sampleIreliaWFinish(fx,.415,88,home)!;
    const dock=sampleIreliaWFinish(fx,.579,88,home)!;
    assert.ok(turn[0].x > .7 && turn[0].y < 0);
    assert.ok(back[0].y < -.65 && back[0].x < turn[0].x);
    for (const b of dock) { assert.ok(b.x < -1.25); assert.ok(b.alpha < .03); }
    assert.ok(dock[0].alpha <= dock[3].alpha);
    assert.equal(sampleIreliaWFinish(fx,IRELIA_W_FINISH_DURATION,88,home), undefined);
  }
});

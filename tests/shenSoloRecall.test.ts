import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findShenSoloLanding, shenSoloRecovery } from '../src/game/systems/shenSoloRecall';
import { REGIONS } from '../src/game/worldData';

test('Shen solo R rejects narrow ledges, overhead solids, danger and the far side of a locked gate',()=>{
  const region = {...REGIONS.ionia_village,width:1550,height:900,platforms:[
    {x:0,y:620,w:65,h:100},
    {x:300,y:620,w:360,h:100},
    {x:690,y:620,w:320,h:100},
    {x:1050,y:620,w:380,h:100},
  ]};
  const caster={x:515,y:560,w:44,h:60};
  const foes=[{x:350,y:560,w:64,h:60}];
  const zones=[{x:685,y:540,w:45,h:100}];
  for(const roll of [0,.24,.57,.99]) {
    const land=findShenSoloLanding(region,caster,foes,zones,[1015],roll);
    assert.ok(land);
    assert.equal(land.footY,620);
    assert.ok(land.x - (foes[0].x+foes[0].w)>=250);
    assert.ok(land.x>=zones[0].x+zones[0].w+24);
    assert.ok(land.x+caster.w<=1010-26);
  }
  assert.equal(findShenSoloLanding(region,caster,foes,[{x:640,y:500,w:400,h:120}],[1015],.5),undefined);
  assert.deepEqual(shenSoloRecovery({hp:500,maxHp:2000}),{heal:225,shield:100});
});

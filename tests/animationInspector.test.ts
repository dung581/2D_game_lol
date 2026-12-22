import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnimationInspector } from '../src/components/AnimationInspector';
import { ANIMATION_CLIPS } from '../src/game/systems/devAnimationCatalog';
import { previewPlayer, drawDevAnimation } from '../src/game/systems/animationPreview';
import { CHAMPION_NAMES } from '../src/game/worldData';
test('Common animation inspector includes every playable champion and isolated pose controls',()=>{
  assert.deepEqual(Object.keys(ANIMATION_CLIPS).sort(),Object.keys(CHAMPION_NAMES).sort());
  for(const [champ,clips] of Object.entries(ANIMATION_CLIPS)){
    assert.ok(clips.length>=10);
    assert.equal(clips.length,new Set(clips.map(x=>x.id)).size);
    for(const id of ['idle','run','jump','hurt','defeat'])assert.ok(clips.some(x=>x.id===id),champ+' '+id);
    for(const c of clips)assert.ok(c.duration>0);
  }
  for(const champ of Object.keys(ANIMATION_CLIPS) as (keyof typeof ANIMATION_CLIPS)[]){
    const html=renderToStaticMarkup(createElement(AnimationInspector,{champion:champ,selected:'idle',onSelect:()=>{}}));
    assert.ok(html.includes(CHAMPION_NAMES[champ]));assert.match(html,/Tự động/);assert.doesNotMatch(html,/<canvas|type="range"/);
    assert.match(html,/aria-pressed="true"/);
  }
  const a=previewPlayer('jump',.5,1,1),b=previewPlayer('idle',0,1,-1);
  a.hp=0;assert.equal(b.hp,100);assert.equal(a.onGround,false);assert.equal(b.facing,-1);
});

test('all preview samples render using the game artist routines, even before textures load',async()=>{
  const oldImage=globalThis.Image;
  globalThis.Image=class { complete=false; naturalWidth=0; } as unknown as typeof Image;
  const noop=()=>{};
  const ctx=new Proxy({}, {get(_t,p){if(p==='createRadialGradient'||p==='createLinearGradient')return ()=>({addColorStop:noop});if(p==='globalAlpha')return 1;return noop;},set(){return true;}}) as CanvasRenderingContext2D;
  try{
    for(const [champ,clips] of Object.entries(ANIMATION_CLIPS)){
      for(const c of clips) for(const t of [0,c.duration/2,c.duration-.001])
        assert.equal(drawDevAnimation(ctx,champ as keyof typeof ANIMATION_CLIPS,c.id,t,previewPlayer('idle',0,1,1)),true,champ+' '+c.id);
    }
    assert.equal(drawDevAnimation(ctx,'yasuo','auto',0,previewPlayer('idle',0,1,1)),false);
  }finally{globalThis.Image=oldImage;}
});

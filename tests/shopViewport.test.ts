import assert from 'node:assert/strict';
import {test} from 'node:test';
import {shopViewportInsets} from '../src/components/shopViewport';
test('shop anchors below player HUD with a 16px gap and reserves touch controls',()=>{
 assert.deepEqual(shopViewportInsets(720,140,false),{top:156,bottom:16});
 assert.deepEqual(shopViewportInsets(844,170,true),{top:186,bottom:211});
 assert.deepEqual(shopViewportInsets(390,100,true),{top:116,bottom:98});
 const tiny=shopViewportInsets(120,113,true);
 assert.ok(tiny.top+tiny.bottom<120);
});

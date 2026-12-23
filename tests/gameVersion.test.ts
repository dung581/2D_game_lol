import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {GAME_VERSION,GameVersionLabel} from '../src/components/GameVersionLabel';
test('Version label shares package release source and all three locations; HUD excludes touch layouts',()=>{
 const pkg=JSON.parse(readFileSync('package.json','utf8'));
 const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
 assert.equal(GAME_VERSION,'v'+pkg.version);
 assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);
 for(const location of ['title','settings','game'] as const){
  const html=renderToStaticMarkup(createElement(GameVersionLabel,{location}));
  assert.match(html,new RegExp('data-game-version="'+location+'"'));
  assert.ok(html.includes(GAME_VERSION));assert.match(html,/text-\[10px\]/);
 }
 assert.match(readFileSync('src/components/GameHud.tsx','utf8'),/!showTouchControls && <GameVersionLabel location="game"/);
 assert.match(readFileSync('src/components/TitleScreen.tsx','utf8'),/GameVersionLabel location="title" className="absolute right-\[.*?\] bottom-\[/);
 assert.match(readFileSync('src/components/GameModals.tsx','utf8'),/GameVersionLabel location="settings"/);
});

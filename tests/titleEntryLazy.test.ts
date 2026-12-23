import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('src/App.tsx', 'utf8');

test('the idle title does not statically import the gameplay HUD, NPC dialogue or render asset graph', () => {
  for (const module of ['./components/GameHud', './components/NpcDialogue', './game/systems/entryAssets', './game/engine']) {
    const escaped = module.replace(/\./g, '\\.');
    assert.doesNotMatch(source, new RegExp(`^import (?!type\\b)[^\\n]*from ['"]${escaped}['"]`, 'm'));
    assert.match(source, new RegExp(`import\\(['"]${escaped}['"]\\)`));
  }
});

test('entry unlocks audio in the gesture callback, loads required UI before starting engine, and checks abort', () => {
  const start = source.indexOf('const beginEntry = useCallback');
  const end = source.indexOf('const handleStartContinue', start);
  const entry = source.slice(start, end);
  assert.ok(entry.indexOf('soundFX.unlockFromUserGesture()') < entry.indexOf('import('));
  assert.match(entry, /if \(!signal\.aborted\) gameplayUiRef\.current = \{ GameHud, NpcDialogue \}/);
  assert.match(entry, /if \(!gameplayUiRef\.current\) \{ setEntryError\(true\); return; \}/);
  assert.match(entry, /if \(controller\.signal\.aborted \|\| entryRequest\.current !== controller\) return;/);
});

test('installed PWA permits both portrait and landscape and title text uses Runeterra', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.orientation, 'any');
  assert.match(readFileSync('src/components/TitleScreen.tsx', 'utf8'), /<h1[^>]*>Khám phá Runeterra<\/h1>/);
});

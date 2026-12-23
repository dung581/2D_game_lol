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

test('new game is gated by an explicit confirmation whenever a save exists; title hotkeys stop in modal', () => {
  const request = source.slice(source.indexOf('const handleNewGame ='),source.indexOf('const handleStartDevMode ='));
  assert.match(request,/existingSave \|\| loadSaveData\(\) \|\| gameState !== 'TITLE_MENU'/);
  assert.match(request,/setActiveModal\('CONFIRM_NEW_GAME'\);\s*return;/);
  assert.match(source,/onConfirmNewGame=\{confirmNewGame\}/);
  assert.match(source,/gameState !== 'TITLE_MENU' \|\| activeModal !== null \|\| loadingEntry/);
  const modal=readFileSync('src/components/GameModals.tsx','utf8');
  assert.match(modal,/role="alertdialog"/);
  assert.match(modal,/autoFocus onClick=\{onCancel\}/);
  assert.match(modal,/onClick=\{onConfirm\}/);
  assert.match(modal,/showModal\(\)/);
  assert.doesNotMatch(modal,/onCancel=\{[^}]*onConfirm/);
  assert.match(readFileSync('src/components/TitleScreen.tsx','utf8'),/hasProgress = existingSave !== null/);
});

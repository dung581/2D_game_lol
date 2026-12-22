import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { advanceYoneMoveAudio, createYoneMoveAudioState, YONE_GAME_AUDIO } from '../src/game/yoneGameAudio';

test('Yone gameplay audio banks contain every local voice/effect file', () => {
  let count = 0;
  for (const [cue, variants] of Object.entries(YONE_GAME_AUDIO)) for (let i = 0; i < variants; i++) {
    const bytes = readFileSync(new URL(`../public/assets/audio/yone/game-audio/${cue}-${i}.ogg`, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'OggS', cue);
    count++;
  }
  assert.equal(count, 157);
});

test('movement voice has a quiet period, does not play while fighting, and idle plays once', () => {
  const audio = createYoneMoveAudioState(), heard: string[] = [];
  for (let i = 0; i < 60; i++) {
    const cue = advanceYoneMoveAudio(audio, .1, true, false);
    if (cue) heard.push(cue);
  }
  assert.deepEqual(heard, ['firstMove']);
  for (let i = 0; i < 200; i++) assert.equal(advanceYoneMoveAudio(audio, .1, true, true), undefined);
  for (let i = 0; i < 40; i++) {
    const cue = advanceYoneMoveAudio(audio, .1, true, false);
    if (cue) heard.push(cue);
  }
  assert.deepEqual(heard, ['firstMove', 'move']);
  for (let i = 0; i < 200; i++) {
    const cue = advanceYoneMoveAudio(audio, .1, false, false);
    if (cue) heard.push(cue);
  }
  assert.deepEqual(heard, ['firstMove', 'move', 'idle']);
});

import { championClipUrl } from '../src/game/audioAssets';
import { SoundFXEngine } from '../src/game/audio';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { advanceYasuoMoveAudio, createYasuoMoveAudio, YASUO_GAME_AUDIO, yasuoImpactCue } from '../src/game/yasuoGameAudio';

test('Yasuo voice, swings and connected-hit sounds are local, with no missing manifest entries', () => {
  assert.ok(YASUO_GAME_AUDIO.q3Voice > 0);
  assert.ok(YASUO_GAME_AUDIO.rVoice > 0);
  assert.ok(YASUO_GAME_AUDIO.basicCast > 0);
  assert.ok(Object.values(YASUO_GAME_AUDIO).every(count => count > 0));
  for (const [cue, count] of Object.entries(YASUO_GAME_AUDIO)) {
    for (let i = 0; i < count; i++) {
      const media = readFileSync(new URL(`../public${championClipUrl('yasuo',cue,i)}`, import.meta.url));
      assert.equal(media.subarray(0, 4).toString(), 'OggS');
    }
  }
  assert.equal(yasuoImpactCue('Q3 Lốc', 'skill', true, 'flesh'), 'q3Hit');
  assert.equal(yasuoImpactCue('E Lướt', 'skill', false, 'flesh'), 'eHit');
  assert.equal(yasuoImpactCue('EQ3 Lốc', 'skill', true, 'flesh'), 'eqHit');
  assert.equal(yasuoImpactCue('Đánh thường', 'basic', true, 'metal'), 'critHit');
});

test('Yasuo movement speech is spaced out and never starts during a skill', () => {
  const state = createYasuoMoveAudio();
  assert.equal(advanceYasuoMoveAudio(state, 2, true, true), undefined);
  assert.equal(advanceYasuoMoveAudio(state, .7, true, false), 'move');
  assert.equal(advanceYasuoMoveAudio(state, 12, true, false), undefined);
  assert.equal(advanceYasuoMoveAudio(state, 4, false, false), undefined);
  assert.equal(advanceYasuoMoveAudio(state, 2, false, false), 'idle');
  assert.equal(advanceYasuoMoveAudio(state, 5, false, false), undefined);
});

test('Wind Wall plays one local looping track and follows SFX, pause and mute', () => {
  const previousAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  const wind: FakeAudio[] = [];
  class FakeAudio {
    volume = 1;
    currentTime = 0;
    loop = false;
    starts = 0;
    stops = 0;
    constructor(readonly src: string) { wind.push(this); }
    canPlayType() { return 'probably'; }
    async play() { this.starts++; }
    pause() { this.stops++; }
  }
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: FakeAudio });
  try {
    const engine = new SoundFXEngine();
    engine.setVolume(.50);
    engine.setChannelVolume('sfx', .05);
    engine.setYasuoWindWallActive(true);
    engine.setYasuoWindWallActive(true);
    assert.equal(wind.length, 1);
    assert.equal(wind[0].src, '/assets/audio/yasuo/game-audio/wLoop-0.ogg');
    assert.equal(wind[0].loop, true);
    assert.equal(wind[0].starts, 1);
    assert.ok(Math.abs(wind[0].volume - .017) < 1e-9);
    engine.setChannelVolume('voice', 0);
    assert.equal(wind[0].starts, 1);
    engine.setChannelVolume('sfx', 0);
    assert.equal(wind[0].stops, 1);
    engine.setChannelVolume('sfx', .05);
    assert.equal(wind[0].starts, 2);
    engine.setYasuoWindWallActive(false);
    assert.equal(wind[0].stops, 2);
    engine.setMuted(true);
    engine.setYasuoWindWallActive(true);
    assert.equal(wind[0].starts, 2);
    engine.setMuted(false);
    assert.equal(wind[0].starts, 3);
    engine.setYasuoWindWallActive(false);
  } finally {
    if (previousAudio) Object.defineProperty(globalThis, 'Audio', previousAudio);
    else Reflect.deleteProperty(globalThis, 'Audio');
  }
});

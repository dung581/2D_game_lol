import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameModals } from '../src/components/GameModals';
import { soundFX, SoundFXEngine } from '../src/game/audio';
import { DEFAULT_GAME_VOLUME, loadChannelVolume, loadGameVolume, normalizeGameVolume, saveChannelVolume, saveGameVolume } from '../src/game/settings';

test('game volume starts at 55%, persists custom values and accepts zero', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  } });
  try {
    assert.equal(loadGameVolume(), .55);
    saveGameVolume(.28);
    assert.equal(loadGameVolume(), .28);
    saveGameVolume(0);
    assert.equal(loadGameVolume(), 0);
    assert.deepEqual([normalizeGameVolume(8), normalizeGameVolume(-1), normalizeGameVolume(NaN)], [1, 0, .55]);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('speaker dialog displays the default game-volume control', () => {
  const html = renderToStaticMarkup(createElement(GameModals, { gameState: 'PAUSED', activeModal: 'AUDIO' } as ComponentProps<typeof GameModals>));
  assert.match(html, /type="range" aria-label="Âm lượng game"[^>]*value="55"/);
  const custom = renderToStaticMarkup(createElement(GameModals, { gameState: 'PAUSED', activeModal: 'AUDIO', volume: .21 } as ComponentProps<typeof GameModals>));
  assert.match(custom, /value="21"/);
});

test('mute does not discard the selected volume', () => {
  const before = soundFX.getVolume();
  assert.equal(before, DEFAULT_GAME_VOLUME);
  try {
    soundFX.setVolume(.29);
    soundFX.setMuted(true);
    assert.equal(soundFX.getVolume(), .29);
    assert.equal(soundFX.toggleMute(), false);
    assert.equal(soundFX.getVolume(), .29);
  } finally {
    soundFX.setVolume(before);
    soundFX.setMuted(false);
  }
});

test('SFX and voice sliders have independent defaults and saved values', () => {
  const storage = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
  } });
  try {
    assert.equal(loadChannelVolume('sfx'), .05);
    assert.equal(loadChannelVolume('voice'), .20);
    saveGameVolume(.25);
    saveChannelVolume('sfx', 0);
    saveChannelVolume('voice', .62);
    const engine = new SoundFXEngine();
    assert.equal(engine.getVolume(), .25);
    assert.equal(engine.getChannelVolume('sfx'), 0);
    assert.equal(engine.getChannelVolume('voice'), .62);
    const html = renderToStaticMarkup(createElement(GameModals, {
      gameState: 'PAUSED', activeModal: 'AUDIO',
      channelVolumes: { sfx: engine.getChannelVolume('sfx'), voice: engine.getChannelVolume('voice') },
    } as ComponentProps<typeof GameModals>));
    assert.match(html, /aria-label="Hiệu ứng \(SFX\)"[^>]*value="0"/);
    assert.match(html, /aria-label="Giọng tướng"[^>]*value="62"/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('R and regular SFX start at 5%; the voice channel remains independent', () => {
  const clips: FakeAudio[] = [];
  class FakeAudio {
    volume = 1;
    currentTime = 0;
    paused = true;
    ended = false;
    error = null;
    plays = 0;
    constructor(readonly src: string) { clips.push(this); }
    canPlayType() { return 'probably'; }
    pause() { this.paused = true; }
    async play() { this.paused = false; this.plays++; }
  }
  const scope = globalThis as typeof globalThis & { Audio: typeof Audio };
  const original = Object.getOwnPropertyDescriptor(scope, 'Audio');
  Object.defineProperty(scope, 'Audio', { configurable: true, value: FakeAudio });
  try {
    const engine = new SoundFXEngine();
    engine.setVolume(.4);
    engine.playYoneR('hit');
    engine.playYoneRVoice();
    assert.equal(engine.playYoneGameSfx('eCast'), true);
    const hit = clips.find(clip => clip.src.endsWith('/r-audio/hit.ogg'))!;
    const voice = clips.find(clip => clip.src.includes('/r-voice/') && clip.plays)!;
    const effect = clips.find(clip => clip.src.includes('/game-audio/'))!;
    assert.ok(Math.abs(hit.volume - .02) < 1e-9);
    assert.ok(Math.abs(effect.volume - .02) < 1e-9);
    assert.ok(Math.abs(voice.volume - .08) < 1e-9);
    engine.setChannelVolume('sfx', 0);
    engine.playYoneR('hit');
    assert.equal(hit.plays, 1);
    assert.equal(effect.volume, 0);
    assert.ok(Math.abs(voice.volume - .08) < 1e-9);
    engine.setChannelVolume('voice', 0);
    assert.equal(voice.volume, 0);
    engine.setChannelVolume('sfx', .25);
    assert.ok(Math.abs(hit.volume - .10) < 1e-9);
    assert.equal(voice.volume, 0);
    engine.setMuted(true);
    assert.equal(hit.volume, 0);
    assert.equal(engine.getChannelVolume('sfx'), .25);
  } finally {
    if (original) Object.defineProperty(scope, 'Audio', original);
    else Reflect.deleteProperty(scope, 'Audio');
  }
});

test('the dedicated audio dialog exposes all controls and mute on any screen', () => {
  for (const gameState of ['TITLE_MENU', 'PLAYING'] as const) {
    const markup = renderToStaticMarkup(createElement(GameModals, {
      gameState, activeModal: 'AUDIO', muted: false,
      volume: .28,
    } as ComponentProps<typeof GameModals>));
    assert.match(markup, /<dialog id="game-audio-dialog" aria-labelledby="game-audio-title"/);
    assert.match(markup, /aria-label="Âm lượng game"[^>]*value="28"/);
    assert.match(markup, /aria-label="Hiệu ứng \(SFX\)"[^>]*value="5"/);
    assert.match(markup, /aria-label="Giọng tướng"[^>]*value="20"/);
    assert.match(markup, /Tắt tiếng tất cả/);
    assert.match(markup, /Đóng cài đặt âm thanh/);
    assert.doesNotMatch(markup, /Tiếp Tục/);
  }
  const muted = renderToStaticMarkup(createElement(GameModals, {
    gameState: 'TITLE_MENU', activeModal: 'AUDIO', muted: true,
  } as ComponentProps<typeof GameModals>));
  assert.match(muted, /Bật lại âm thanh/);
});

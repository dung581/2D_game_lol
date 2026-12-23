import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoundFXEngine } from '../src/game/audio';

test('trusted entry warms one champion; Safari playback uses decoded, already-ready clips', async (t) => {
  const fetched: string[] = [];
  const started: { length: number; output: Gain; loop: boolean }[] = [];
  const gains: Gain[] = [];
  let resumes = 0;
  class Gain {
    gain = { value: 1 };
    connect() { }
    disconnect() { }
  }
  class BufferSource extends EventTarget {
    buffer = { length: 0, numberOfChannels: 2 };
    output = new Gain();
    loop = false;
    connect(output: Gain) { this.output = output; }
    disconnect() { }
    start() { started.push({ length: this.buffer.length, output: this.output, loop: this.loop }); }
    stop() { this.dispatchEvent(new Event('ended')); }
  }
  class InterruptedContext {
    state = 'interrupted';
    destination = { type: 'destination' };
    resume() { resumes++; this.state = 'running'; return Promise.resolve(); }
    createGain() { const gain = new Gain(); gains.push(gain); return gain; }
    createBufferSource() { return new BufferSource(); }
    async decodeAudioData(data: ArrayBuffer) { return { length: data.byteLength, numberOfChannels: 2 }; }
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(url.endsWith('qCast-0.ogg') ? 120 : 90) };
  });
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { AudioContext: InterruptedContext } });
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: class {
    constructor() { throw new Error('Decoded audio must not require HTMLMediaElement playback'); }
  } });
  try {
    const engine = new SoundFXEngine();
    engine.unlockFromUserGesture();
    assert.equal(resumes, 1);
    assert.equal(fetched.length, 0);
    await engine.prepareChampionAudio('yasuo');
    assert.equal(fetched.length, 12);
    assert.ok(fetched.every(url => url.startsWith('/assets/audio/yasuo/game-audio/')));
    assert.ok(fetched.includes('/assets/audio/yasuo/game-audio/move-0.ogg'));
    assert.ok(fetched.includes('/assets/audio/yasuo/game-audio/qCast-0.ogg'));

    t.mock.method(Math, 'random', () => .99);
    assert.equal(engine.playYasuoSfx('qCast'), true);
    assert.ok(fetched.includes('/assets/audio/yasuo/game-audio/qCast-1.ogg'));
    assert.equal(started[0].length, 120);
    assert.equal(started[0].output, gains[1]);
    assert.equal(engine.playYasuoVoice('move'), true);
    assert.ok(fetched.includes('/assets/audio/yasuo/game-audio/move-11.ogg'));
    assert.equal(started[1].output, gains[2]);
    engine.setChannelVolume('voice', .37);
    assert.equal(started[1].output.gain.value, .37);
    assert.equal(engine.playYasuoVoice('move'), false, 'Speech never overlaps ordinary voice');
    engine.setYasuoWindWallActive(true);
    assert.equal(started[2].loop, true);
    engine.setYasuoWindWallActive(false);
    engine.setMuted(true);
    assert.equal(gains[0].gain.value, 0);
    assert.equal(engine.playYasuoVoice('move', true), false);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(started.length, 3, 'No stale cue auto-plays when a late variant arrives');
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (previousAudio) Object.defineProperty(globalThis, 'Audio', previousAudio);
    else Reflect.deleteProperty(globalThis, 'Audio');
  }
});

test('media fallback keeps player speech above bot priority, reuses SFX, and retries wind after failure', async (t) => {
  const created: MockAudio[] = [];
  let windSupported = false;
  let windFailures = 1;
  let windTries = 0;
  class MockAudio {
    readyState = 4;
    paused = true;
    ended = false;
    currentTime = 0;
    error = null;
    constructor(readonly src: string) { created.push(this); }
    canPlayType() { return this.src.includes('wLoop') && !windSupported ? '' : 'probably'; }
    load() {}
    pause() { this.paused = true; }
    play() {
      if (this.src.includes('wLoop')) {
        windTries++;
        if (windFailures-- > 0) return Promise.reject(new Error('web autoplay restriction'));
      }
      this.paused = false;
      return Promise.resolve();
    }
  }
  const priorWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const priorAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  Object.defineProperty(globalThis, 'window', {configurable:true, value: {}});
  Object.defineProperty(globalThis, 'Audio', {configurable:true, value: MockAudio});
  t.mock.method(Math, 'random', () => 0);
  try {
    const engine = new SoundFXEngine();
    assert.equal(engine.playYasuoVoice('rVoice', true, 'bot'), true);
    const bot = created.find(a => a.src.includes('rVoice'))!;
    assert.equal(bot.paused, false);
    assert.equal(engine.playYasuoVoice('q3Voice', true), true);
    const player = created.find(a => a.src.includes('q3Voice'))!;
    assert.equal(bot.paused, true);
    assert.equal(player.paused, false);
    assert.equal(engine.playYasuoVoice('rVoice', true, 'bot'), false);
    assert.equal(player.paused, false, 'bot priority cannot stop the player voice');

    engine.playYasuoSfx('qCast');
    engine.playYasuoSfx('qCast');
    engine.playYasuoSfx('qCast');
    const clips = created.filter(a => a.src.includes('/qCast'));
    assert.equal(clips.length, 2, 'bounded pool does not restart the first impact');
    assert.ok(clips.every(a => !a.paused));
    clips[0].pause();
    engine.playYasuoSfx('qCast');
    assert.equal(created.filter(a => a.src.includes('/qCast')).length, 2);
    assert.equal(clips[0].paused, false);

    engine.setYasuoWindWallActive(true);
    assert.equal(windTries, 0);
    windSupported = true;
    engine.setChannelVolume('sfx', .1);
    assert.equal(windTries, 1);
    await Promise.resolve();
    engine.setChannelVolume('sfx', .2);
    assert.equal(windTries, 2);
    engine.setYasuoWindWallActive(false);
    assert.ok(created.filter(a => a.src.includes('wLoop')).every(a => a.paused));
  } finally {
    if (priorWindow) Object.defineProperty(globalThis, 'window', priorWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (priorAudio) Object.defineProperty(globalThis, 'Audio', priorAudio);
    else Reflect.deleteProperty(globalThis, 'Audio');
  }
});

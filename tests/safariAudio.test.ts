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
    assert.ok(fetched.every(url => url.startsWith('/assets/yasuo/game-audio/')));
    assert.ok(fetched.includes('/assets/yasuo/game-audio/move-0.ogg'));
    assert.ok(fetched.includes('/assets/yasuo/game-audio/qCast-0.ogg'));

    t.mock.method(Math, 'random', () => .99);
    assert.equal(engine.playYasuoSfx('qCast'), true);
    assert.ok(fetched.includes('/assets/yasuo/game-audio/qCast-1.ogg'));
    assert.equal(started[0].length, 120);
    assert.equal(started[0].output, gains[1]);
    assert.equal(engine.playYasuoVoice('move'), true);
    assert.ok(fetched.includes('/assets/yasuo/game-audio/move-11.ogg'));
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

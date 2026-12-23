import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoundFXEngine } from '../src/game/audio';

function setGlobal(name: string, value: unknown): () => void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  return () => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else Reflect.deleteProperty(globalThis, name);
  };
}

function installCodecProbe(ogg: boolean, aac: boolean): () => void {
  return setGlobal('document', {
    createElement(tag: string) {
      assert.equal(tag, 'audio');
      return { canPlayType: (type: string) => (type.includes('ogg') ? ogg : type.includes('mp4') && aac) ? 'probably' : '' };
    },
  });
}

class Gain {
  gain = { value: 1 };
  connect() {}
  disconnect() {}
}

test('legacy Safari chooses AAC directly for startup and uses callback-only Web Audio decoding', async (t) => {
  const fetched: string[] = [];
  let starts = 0;
  class Source extends EventTarget {
    connect() {}
    disconnect() {}
    start() { starts++; }
  }
  class LegacyContext {
    state = 'running';
    destination = {};
    createGain() { return new Gain(); }
    createBufferSource() { return new Source(); }
    decodeAudioData(_bytes: ArrayBuffer, success: (buffer: unknown) => void) {
      queueMicrotask(() => success({ length: 120, numberOfChannels: 1 }));
      // Simulate callback-only Safari, no returned Promise.
    }
  }
  const restore = [
    installCodecProbe(false, true),
    setGlobal('window', { webkitAudioContext: LegacyContext }),
    setGlobal('Audio', class { constructor() { throw new Error('Decoded clips must not allocate media elements'); } }),
  ];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(120) };
  });
  t.mock.method(Math, 'random', () => 0);
  try {
    const engine = new SoundFXEngine();
    await engine.prepareChampionAudio('yasuo');
    assert.equal(fetched.length, 12);
    assert.ok(fetched.every(url => url.endsWith('.m4a')));
    assert.equal(new Set(fetched).size, 12);
    assert.equal(engine.playYasuoSfx('qCast'), true);
    assert.equal(starts, 1);
    assert.equal(fetched.length, 12, 'warmed cue uses canonical decoded cache without refetch');
  } finally { restore.reverse().forEach(fn => fn()); }
});

test('legacy AAC-only media path uses m4a for Yasuo, Yone named lines/effects and Ionian voices/SFX', async (t) => {
  const created: string[] = [], played: string[] = [];
  class AacAudio {
    paused = true;
    ended = false;
    error = null;
    readyState = 4;
    currentTime = 0;
    volume = 1;
    constructor(readonly src: string) { created.push(src); }
    canPlayType(type: string) { return type.includes('mp4') ? 'probably' : ''; }
    load() {}
    pause() { this.paused = true; }
    play() { played.push(this.src); this.paused = false; return Promise.resolve(); }
  }
  const restore = [installCodecProbe(false, true), setGlobal('window', {}), setGlobal('Audio', AacAudio)];
  t.mock.method(Math, 'random', () => 0);
  try {
    const engine = new SoundFXEngine();
    engine.playYasuoSfx('qCast');
    engine.setYasuoWindWallActive(true);
    engine.setYasuoWindWallActive(false);
    engine.playYoneR('hit');
    engine.playYoneRVoice();
    engine.playYoneEVoice('cast');
    for (const champion of ['irelia', 'karma', 'shen'] as const) {
      engine.preloadChampionGameAudio(champion);
      engine.playIonianCue(champion, 'r');
      engine.playIonianImpact(champion, 'basicHit');
    }
    assert.ok(created.length > 20);
    assert.ok(created.every(url => url.endsWith('.m4a')));
    assert.ok(played.every(url => url.endsWith('.m4a')));
    assert.ok(played.some(url => url.includes('wLoop')));
    assert.ok(played.some(url => url.includes('/r-audio/hit.')));
    assert.ok(played.some(url => url.includes('/r-voice/')));
    assert.ok(played.some(url => url.includes('/e-voice/')));
    for (const champion of ['irelia','karma','shen']) {
      assert.ok(played.some(url => url.includes('/' + champion + '/sfx/r-sfx.')), champion);
      assert.ok(played.some(url => url.includes('/' + champion + '/sfx/basicHit-sfx.')), champion);
    }
    await Promise.resolve();
  } finally { restore.reverse().forEach(fn => fn()); }
});

test('Vorbis-capable Web Audio chooses only Ogg; a real decode failure retries AAC and future cues use that codec', async (t) => {
  const fetched: string[] = [];
  let rejectOgg = false;
  class Context {
    state = 'running';
    destination = {};
    createGain() { return new Gain(); }
    async decodeAudioData(data: ArrayBuffer) {
      if (rejectOgg && new Uint8Array(data)[0] === 0) throw new Error('Vorbis decoder unavailable');
      return { length: 120, numberOfChannels: 1 };
    }
  }
  const restore = [installCodecProbe(true, true), setGlobal('window', { AudioContext: Context })];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => Uint8Array.of(url.endsWith('.ogg') ? 0 : 1).buffer };
  });
  try {
    const modern = new SoundFXEngine();
    await modern.prepareChampionAudio('yasuo');
    assert.equal(fetched.length, 12);
    assert.ok(fetched.every(url => url.endsWith('.ogg')));
    fetched.length = 0;
    rejectOgg = true;
    const old = new SoundFXEngine();
    await old.prepareChampionAudio('yasuo');
    assert.ok(fetched.some(url => url.endsWith('.ogg')));
    assert.ok(fetched.some(url => url.endsWith('.m4a')));
    assert.equal(new Set(fetched).size, fetched.length, 'no duplicate transport requests');
    fetched.length = 0;
    await old.prepareChampionAudio('yone');
    assert.ok(fetched.length > 0 && fetched.every(url => url.endsWith('.m4a')));
  } finally { restore.reverse().forEach(fn => fn()); }
});

test('a network failure is not mistaken for a codec failure', async (t) => {
  const fetched: string[] = [];
  class Context {
    state = 'running';
    destination = {};
    createGain() { return new Gain(); }
    async decodeAudioData() { return { length: 1, numberOfChannels: 1 }; }
  }
  const restore = [installCodecProbe(true, true), setGlobal('window', { AudioContext: Context })];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    fetched.push(url);
    return { ok: false };
  });
  try {
    const engine = new SoundFXEngine();
    await engine.prepareChampionAudio('yasuo');
    assert.equal(fetched.length, 12);
    assert.ok(fetched.every(url => url.endsWith('.ogg')));
  } finally { restore.reverse().forEach(fn => fn()); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundFXEngine } from '../src/game/audio';
test('Irelia W plays the native charge and shout, then the release sound and shout through media', () => {
  const played: string[] = [];
  class FakeAudio {
    readyState = 3;
    currentTime = 0;
    volume = 1;
    error = null;
    paused = true;
    ended = false;
    constructor(public src: string) {}
    canPlayType() { return 'probably'; }
    load() {}
    play() { played.push(this.src); this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  Object.defineProperty(globalThis, 'Audio', { configurable: true, value: FakeAudio });
  try {
    const engine = new SoundFXEngine();
    engine.preloadChampionGameAudio('irelia');
    engine.playIreliaWCharge();
    engine.playIonianCue('irelia', 'w');
    assert.deepEqual(played, [
      '/assets/audio/irelia/sfx/wcharge-sfx.ogg',
      '/assets/audio/irelia/game-audio/wchargeVoice-0.ogg',
      '/assets/audio/irelia/sfx/w-sfx.ogg',
      '/assets/audio/irelia/game-audio/wVoice-0.ogg',
    ]);
    engine.setChannelVolume('voice', 0);
    engine.playIreliaWCharge();
    assert.deepEqual(played.slice(4), ['/assets/audio/irelia/sfx/wcharge-sfx.ogg']);
  } finally {
    if (before) Object.defineProperty(globalThis, 'Audio', before);
    else Reflect.deleteProperty(globalThis, 'Audio');
  }
});

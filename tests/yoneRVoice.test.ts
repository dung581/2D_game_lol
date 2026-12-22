import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chooseYoneRVoice, YONE_R_VOICE_LINES } from '../src/game/yoneRVoice';

test('six authentic local voice tracks can be selected without an immediate repeat', () => {
  assert.equal(YONE_R_VOICE_LINES.length, 6);
  const picked = YONE_R_VOICE_LINES.map((_line, index) => chooseYoneRVoice(undefined, () => (index + .5) / 6));
  assert.deepEqual(picked, [...YONE_R_VOICE_LINES]);
  for (const line of YONE_R_VOICE_LINES) {
    const bytes = readFileSync(new URL('../public/assets/audio/yone/r-voice/' + line + '.ogg', import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'OggS');
    assert.notEqual(chooseYoneRVoice(line, () => .5), line);
  }
});

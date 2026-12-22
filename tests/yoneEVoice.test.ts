import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chooseYoneEVoice, YONE_E_LINES, YONE_E_VOICE_CHANCE } from '../src/game/yoneEVoice';

test('Yone E has independent 50% cast and 70% recall voice pools', () => {
  assert.deepEqual(YONE_E_VOICE_CHANCE, { cast: .50, recall: .70 });
  for (const phase of ['cast', 'recall'] as const) {
    const chance = YONE_E_VOICE_CHANCE[phase];
    assert.equal(chooseYoneEVoice(phase, () => chance), undefined);
    for (const [index, line] of YONE_E_LINES[phase].entries()) {
      const rolls = [chance - .001, (index + .5) / 3];
      assert.equal(chooseYoneEVoice(phase, () => rolls.shift()!), line);
      const bytes = readFileSync(new URL('../public/assets/audio/yone/e-voice/' + line + '.ogg', import.meta.url));
      assert.equal(bytes.toString('ascii', 0, 4), 'OggS');
    }
  }
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { GAME_AUDIO_ROOT, championClipUrl, yoneREffectUrl, yoneVoiceUrl } from '../src/game/audioAssets';
import { ionianLocalClip, ionianLocalPreload } from '../src/game/ionianGameAudio';
import { YONE_E_LINES } from '../src/game/yoneEVoice';
import { YONE_R_VOICE_LINES } from '../src/game/yoneRVoice';

test('all packaged audio stays in the common public root, with an AAC-LC sibling for every Ogg', () => {
  const mediaExtension = /\.(?:ogg|opus|wav|mp3|m4a|aac|flac)$/i;
  const published = readdirSync('public', { recursive: true, encoding: 'utf8' })
    .map(file => file.replaceAll('\\', '/')).filter(file => mediaExtension.test(file));
  assert.ok(published.length > 300);
  assert.ok(published.every(file => file.startsWith(GAME_AUDIO_ROOT.slice(1) + '/')));
  if (existsSync('local-ionian-audio')) {
    const legacy = readdirSync('local-ionian-audio', { recursive: true, encoding: 'utf8' });
    assert.ok(legacy.every(file => !mediaExtension.test(file)));
  }
  const src = readdirSync('src', { recursive: true, encoding: 'utf8' });
  assert.ok(src.every(file => !mediaExtension.test(file)));
  const oggs = published.filter(file => file.endsWith('.ogg'));
  const aac = published.filter(file => file.endsWith('.m4a'));
  assert.ok(oggs.length > 300);
  assert.equal(aac.length, oggs.length);
  for (const file of oggs) {
    assert.equal(readFileSync('public/' + file).subarray(0,4).toString(), 'OggS');
    const alternate = file.replace(/\.ogg$/, '.m4a');
    assert.ok(aac.includes(alternate), alternate);
    assert.equal(readFileSync('public/' + alternate).subarray(4,8).toString(), 'ftyp');
  }
});

test('shared resolver preserves original cue aliases and published preload paths', () => {
  assert.equal(championClipUrl('yasuo', 'basicFlesh', 2), championClipUrl('yasuo', 'basicFlesh', 0));
  assert.notEqual(championClipUrl('yasuo', 'basicFlesh', 1), championClipUrl('yasuo', 'basicFlesh', 0));
  assert.equal(ionianLocalClip('karma', 'mantraQ', 'voice'), ionianLocalClip('karma', 'q', 'voice'));
  assert.equal(ionianLocalClip('shen', 'empoweredBasic', 'voice'), ionianLocalClip('shen', 'basic', 'voice'));
  const urls = [
    ...ionianLocalPreload('karma'), ...ionianLocalPreload('shen'), ...ionianLocalPreload('irelia'),
    ...YONE_E_LINES.cast.map(clip => yoneVoiceUrl('e', clip)), ...YONE_E_LINES.recall.map(clip => yoneVoiceUrl('e', clip)),
    ...YONE_R_VOICE_LINES.map(clip => yoneVoiceUrl('r', clip)),
    ...['charge','charge-alt','dash','hit','gust'].map(yoneREffectUrl),
  ];
  for (const url of urls) assert.ok(existsSync('public' + url), url);
});

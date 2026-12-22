import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChampionSkillPanel } from '../src/components/ChampionSkillPanel';
import type { HudSnapshot } from '../src/game/types';

test('Avatar skills default to passive with one detail panel and every champion has five icon choices', () => {
  for (const champion of ['yasuo', 'yone', 'karma', 'shen', 'irelia'] as const) {
    const hud = { champion, level: 4, attackDamage: 100, maxCdQ: 4, maxCdW: 5, maxCdE: 6, maxCdR: 7 } as HudSnapshot;
    const markup = renderToStaticMarkup(createElement(ChampionSkillPanel, { hud }));
    assert.equal((markup.match(/data-champion-skill=/g) ?? []).length, 5, champion);
    assert.match(markup, /data-champion-skill="Nội tại"[^>]*aria-pressed="true"/);
    assert.equal((markup.match(/<h3/g) ?? []).length, 1);
    assert.equal((markup.match(/id="champion-skill-detail"/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /Hồi [4567] giây/);
  }
});

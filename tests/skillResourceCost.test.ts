import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SkillResourceCost } from '../src/components/SkillResourceCost';

test('Ability resource costs use a bottom-right blue, red or yellow badge and hide free casts', () => {
  const render = (cost?: Parameters<typeof SkillResourceCost>[0]['cost']) =>
    renderToStaticMarkup(createElement(SkillResourceCost, { cost }));
  for (const [kind, color] of [['mana', '#38bdf8'], ['rage', '#f87171'], ['energy', '#facc15']] as const) {
    const badge = render({ kind, amount: 45 });
    assert.ok(badge.includes(`data-skill-resource-cost="${kind}"`));
    assert.match(badge, /bottom-0 right-0/);
    assert.ok(badge.includes(`color:${color}`));
    assert.match(badge, />45<\/span>/);
  }
  assert.equal(render({ kind: 'mana', amount: 0 }), '');
  assert.equal(render(), '');
});

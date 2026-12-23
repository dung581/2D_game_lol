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

test('Mobile radial cost is a separate rounded badge at five o’clock; desktop unchanged', async () => {
  const { WildRiftCombatCluster } = await import('../src/components/MobileControls');
  const skill = { hotkey: 'Q', label: 'Q', cd: 2, maxCd: 4, size: 48, right: 112, bottom: 4,
    resourceCost: { kind: 'mana' as const, amount: 200 }, onClick: () => {} };
  const markup = renderToStaticMarkup(createElement(WildRiftCombatCluster, {
    isYone: false, skills: [skill], onTouchKey: () => {},
  }));
  assert.match(markup, /overflow-hidden rounded-full/);
  assert.match(markup, /<\/button><span[^>]+data-skill-resource-cost="mana"[^>]+left-\[75%\] top-\[93\.3%\][^>]+rounded-full[^>]*>200<\/span>/);
  assert.equal(renderToStaticMarkup(createElement(SkillResourceCost, { cost: { kind: 'energy', amount: 0 }, placement: 'radial' })), '');
  const energy = renderToStaticMarkup(createElement(SkillResourceCost, { cost: { kind: 'energy', amount: 40 }, placement: 'radial' }));
  assert.match(energy, /pointer-events-none/);
  assert.match(energy, /color:#facc15/);
});

test('Mobile cooldown digits overlay the exact skill center without participating in icon flex layout', async () => {
  const { WildRiftCombatCluster } = await import('../src/components/MobileControls');
  const q = { hotkey: 'Q', label: 'Q', cd: 1.5, maxCd: 8, size: 48, right: 112, bottom: 4, iconSrc: '/q.png',
    resourceCost: { kind: 'mana' as const, amount: 20 }, onClick: () => {} };
  const markup = (cd: number, lockReason?: string) => renderToStaticMarkup(createElement(WildRiftCombatCluster, {
    isYone: false, skills: [{...q, cd, lockReason}], onTouchKey: () => {},
  }));
  const html = markup(1.5);
  assert.match(html, /data-mobile-skill-cooldown="true"[^>]*absolute inset-0 z-10 grid place-items-center[^>]*>1\.5<\/span>/);
  assert.match(markup(12.1), /data-mobile-skill-cooldown="true"[^>]*>13<\/span>/);
  assert.doesNotMatch(markup(0), /data-mobile-skill-cooldown/);
  assert.doesNotMatch(markup(2,'Không đủ MP'), /data-mobile-skill-cooldown/);
  assert.match(html, /<\/button><span[^>]+data-skill-resource-cost="mana"/);
});

test('Mobile fullscreen control and unused browser listeners are removed from title and HUD', async () => {
  const { readFileSync } = await import('node:fs');
  for (const path of ['src/components/MobileControls.tsx','src/components/GameHud.tsx','src/components/TitleScreen.tsx']) {
    assert.doesNotMatch(readFileSync(path,'utf8'),/MobileFullscreenButton|useMobileFullscreen|requestFullscreen|fullscreenchange/);
  }
  const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
  assert.equal(manifest.display,'standalone');
});

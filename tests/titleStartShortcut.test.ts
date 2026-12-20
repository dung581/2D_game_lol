import test from 'node:test';
import assert from 'node:assert/strict';
import { isTitleStartShortcut } from '../src/game/systems/titleStartShortcut';

const key = {
  code: 'Enter', repeat: false, defaultPrevented: false, isComposing: false,
  ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
};

test('unfocused Enter, NumpadEnter and Space start the title loading flow', () => {
  for (const code of ['Enter', 'NumpadEnter', 'Space']) {
    assert.equal(isTitleStartShortcut({ ...key, code }, false), true);
  }
  assert.equal(isTitleStartShortcut({ ...key, code: 'KeyQ' }, false), false);
});

test('title shortcuts respect focused buttons, repeat, modifiers and handled events', () => {
  assert.equal(isTitleStartShortcut(key, true), false);
  for (const prop of ['repeat', 'ctrlKey', 'metaKey', 'shiftKey', 'altKey', 'isComposing', 'defaultPrevented'] as const) {
    assert.equal(isTitleStartShortcut({ ...key, [prop]: true }, false), false, prop);
  }
});

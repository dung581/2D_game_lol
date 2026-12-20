import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareEntryAssets, type EntryProgress } from '../src/game/systems/entryPreparation';

test('entry progress counts every finished job and invalid assets do not stop entry', async () => {
  const progress: EntryProgress[] = [];
  await prepareEntryAssets([async () => {}, async () => { throw new Error('404'); }],
    value => progress.push(value));
  assert.deepEqual(progress.map(value => value.completed), [0, 1, 2]);
  assert.equal(progress.at(-1)?.timedOut, false);
});

test('entry stops waiting at the deadline and releases pending work', async () => {
  let aborted = false;
  const progress: EntryProgress[] = [];
  await prepareEntryAssets([signal => new Promise(resolve => {
    signal.addEventListener('abort', () => { aborted = true; resolve(undefined); }, { once: true });
  })], value => progress.push(value), 5);
  assert.equal(aborted, true);
  assert.deepEqual(progress.at(-1), { completed: 0, total: 1, timedOut: true });
});

test('unmount cancels the wait without publishing late progress', async () => {
  const external = new AbortController();
  const progress: EntryProgress[] = [];
  const result = prepareEntryAssets([() => new Promise(() => {})],
    value => progress.push(value), 5500, external.signal);
  external.abort();
  await result;
  assert.equal(progress.length, 1);
});

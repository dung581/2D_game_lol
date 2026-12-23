import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { clearSaveData, createInitialSave, loadSaveData, writeSaveData } from '../src/game/save';
import {
  PORO_POTION_BASE_HEAL_PERCENT,
  PORO_POTION_MAX_HEAL_PERCENT,
} from '../src/game/worldData';

const SAVE_KEY = 'yasuo_runeterra_save_v1';

class MemoryStorage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  getItem(key: string) { return this.map.get(key) ?? null; }
  key(index: number) { return Array.from(this.map.keys())[index] ?? null; }
  removeItem(key: string) { this.map.delete(key); }
  setItem(key: string, value: string) { this.map.set(key, value); }
}

const originalStorage = (globalThis as { localStorage?: unknown }).localStorage;
let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  if (originalStorage === undefined) {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  } else {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  }
});

test('loadSaveData returns null when empty, malformed JSON, or missing numeric level/gold', () => {
  assert.equal(loadSaveData(), null);

  storage.setItem(SAVE_KEY, '{not-valid-json');
  assert.equal(loadSaveData(), null);

  storage.setItem(SAVE_KEY, JSON.stringify({ level: '5', gold: 100 }));
  assert.equal(loadSaveData(), null);

  storage.setItem(SAVE_KEY, JSON.stringify({ level: 5 }));
  assert.equal(loadSaveData(), null);
});

test('loadSaveData returns null safely when localStorage throws', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem() { throw new Error('SecurityError'); },
    },
    configurable: true,
  });
  assert.equal(loadSaveData(), null);
});

test('loadSaveData writes and reloads valid save data', () => {
  const save = {
    ...createInitialSave(),
    level: 7,
    gold: 850,
    hpPotions: 3,
    firstPotionGranted: true,
    hpPotionHealPercent: 12,
    currentRegion: 'ionia_forest' as const,
    unlockedRegions: ['wasteland_prologue', 'ionia_village', 'ionia_forest'] as Array<'wasteland_prologue' | 'ionia_village' | 'ionia_forest'>,
    questIndex: 2,
    questCompletionOrder: ['q_tutorial_wasteland', 'q_karma_first_potions', 'q_ionia_spirits'],
    questAcceptedIds:['q_ionia_boss'],
    questKills: 4,
    totalKills: 25,
    bossesDefeated: ['boss_azakana'] as Array<'boss_azakana'>,
  };
  writeSaveData(save);

  assert.deepEqual(loadSaveData(), save);

  clearSaveData();
  assert.equal(loadSaveData(), null);
});

test('loadSaveData normalizes legacy saves missing firstPotionGranted and validates potion tiers and retains unlimited potion stock', () => {
  // Legacy save with questIndex > 0 should mark firstPotionGranted = true
  storage.setItem(SAVE_KEY, JSON.stringify({
    level: 4,
    gold: 400,
    questIndex: 1,
    hpPotions: 99,
    hpPotionHealPercent: 999,
    unlockedRegions: [],
    bossesDefeated: 'invalid',
  }));

  const normalized = loadSaveData();
  assert.ok(normalized);
  assert.equal(normalized.firstPotionGranted, true);
  assert.equal(normalized.hpPotionHealPercent, PORO_POTION_MAX_HEAL_PERCENT);
  assert.equal(normalized.hpPotions, 99);
  assert.deepEqual(normalized.unlockedRegions, ['wasteland_prologue']);
  assert.deepEqual(normalized.bossesDefeated, []);

  // Legacy save at questIndex 0 with 0 potions keeps firstPotionGranted = false and clamps below minimum
  storage.setItem(SAVE_KEY, JSON.stringify({
    level: 2,
    gold: 50,
    questIndex: 0,
    hpPotions: -3,
    hpPotionHealPercent: 2,
  }));

  const clampedLow = loadSaveData();
  assert.ok(clampedLow);
  assert.equal(clampedLow.firstPotionGranted, false);
  assert.equal(clampedLow.hpPotionHealPercent, PORO_POTION_BASE_HEAL_PERCENT);
  assert.equal(clampedLow.hpPotions, 0);
});

test('loadSaveData preserves the latest recoverable gold pouch', () => {
  const data = createInitialSave();
  data.deathGoldPouch = { regionId: 'wasteland_prologue', x: 680, y: 928, amount: 44 };
  writeSaveData(data);
  assert.deepEqual(loadSaveData()?.deathGoldPouch, data.deathGoldPouch);
  writeSaveData({ ...data, deathGoldPouch: { ...data.deathGoldPouch, y: 1425 } });
  assert.equal(loadSaveData()?.deathGoldPouch, undefined);
});

test('MP potion upgrade is stored separately from HP and old saves preserve their purchased tier at the new 10% base',()=>{
 const legacy={...createInitialSave(),manaPotions:3,hpPotionHealPercent:15};
 delete legacy.manaPotionHealPercent;
 delete legacy.manaPotionBalanceVersion;
 writeSaveData(legacy);
 const old=loadSaveData()!;
 assert.equal(old.manaPotionHealPercent,10);assert.equal(old.manaPotions,3);assert.equal(old.hpPotionHealPercent,15);
 writeSaveData({...legacy,manaPotionHealPercent:27,manaPotions:145,hpPotions:171});
 const result=loadSaveData()!;
 assert.equal(result.manaPotionHealPercent,17);assert.equal(result.manaPotions,145);assert.equal(result.hpPotions,171);assert.equal(result.hpPotionHealPercent,15);
 assert.equal(result.manaPotionBalanceVersion,1);
 writeSaveData(result);assert.equal(loadSaveData()?.manaPotionHealPercent,17,'new save never nerfs a second time');
});

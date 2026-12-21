const MELEE_TARGETING_KEY = 'yasuo-game:melee-targeting';
export function loadMeleeTargeting(): boolean {
  try { return globalThis.localStorage?.getItem(MELEE_TARGETING_KEY) === 'on'; }
  catch { return false; }
}
export function saveMeleeTargeting(on: boolean): void {
  try { globalThis.localStorage?.setItem(MELEE_TARGETING_KEY, on ? 'on' : 'off'); }
  catch { /* Storage is optional; the setting still works for this session. */ }
}

const AUTO_ATTACK_ON_FOCUS_KEY = 'yasuo-game:auto-attack-on-focus';
export function loadAutoAttackOnFocus(): boolean {
  try { return globalThis.localStorage?.getItem(AUTO_ATTACK_ON_FOCUS_KEY) === 'on'; }
  catch { return false; }
}
export function saveAutoAttackOnFocus(on: boolean): void {
  try { globalThis.localStorage?.setItem(AUTO_ATTACK_ON_FOCUS_KEY, on ? 'on' : 'off'); }
  catch { /* Keep working when storage is unavailable. */ }
}

export const DEFAULT_GAME_VOLUME = .55;
export const DEFAULT_CHANNEL_VOLUME = { sfx: .05, voice: .20 } as const;
export type AudioChannel = keyof typeof DEFAULT_CHANNEL_VOLUME;
const GAME_VOLUME_KEY = 'yasuo-game:volume';
const channelVolumeKey = (channel: AudioChannel) => `yasuo-game:volume:${channel}`;

export function normalizeGameVolume(volume: number, fallback = DEFAULT_GAME_VOLUME): number {
  return Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : fallback;
}

function loadVolume(key: string, fallback: number): number {
  try {
    const saved = globalThis.localStorage?.getItem(key);
    return saved == null || saved.trim() === '' ? fallback : normalizeGameVolume(Number(saved), fallback);
  } catch { return fallback; }
}

function saveVolume(key: string, volume: number, fallback: number): void {
  try { globalThis.localStorage?.setItem(key, String(normalizeGameVolume(volume, fallback))); }
  catch { /* Keep working when storage is unavailable. */ }
}

export const loadGameVolume = () => loadVolume(GAME_VOLUME_KEY, DEFAULT_GAME_VOLUME);
export const saveGameVolume = (volume: number) => saveVolume(GAME_VOLUME_KEY, volume, DEFAULT_GAME_VOLUME);
export const loadChannelVolume = (channel: AudioChannel) => loadVolume(channelVolumeKey(channel), DEFAULT_CHANNEL_VOLUME[channel]);
export const saveChannelVolume = (channel: AudioChannel, volume: number) =>
  saveVolume(channelVolumeKey(channel), volume, DEFAULT_CHANNEL_VOLUME[channel]);

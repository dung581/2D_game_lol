import type { PlayerSaveData } from '../types';

export const IONIA_GEAR = {
  blade: { title: 'Kiếm Phiến Ionia', cost: 180, attack: 12, defense: 0, merchant: 'merchant_irelia' },
  guard: { title: 'Linh Kiếm Hộ Thể', cost: 180, attack: 0, defense: 10, merchant: 'merchant_shen' },
} as const;
export type IoniaGear = keyof typeof IONIA_GEAR;

export function ioniaGearBonus(owned?: PlayerSaveData['ioniaGear']) {
  return { attack: owned?.blade ? IONIA_GEAR.blade.attack : 0, defense: owned?.guard ? IONIA_GEAR.guard.defense : 0 };
}

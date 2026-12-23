import type { PlayerSaveData } from '../types';

export const IONIA_GEAR = {
  doranBlade: { title: 'Kiếm Doran', cost: 450, slot: 'starter', attack: 10, defense: 0, merchant: 'merchant_irelia', icon: '/assets/items/doran-blade.png', minLevel: 3, omnivamp: 0.025 },
  doranRing: { title: 'Nhẫn Doran', cost: 450, slot: 'starter', attack: 0, defense: 0, magicPower: 10, merchant: 'merchant_arelia', icon: '/assets/items/doran-ring.png', minLevel: 3 },
  doran: { title: 'Khiên Doran', cost: 450, slot: 'starter', attack: 0, defense: 0, merchant: 'merchant_shen', icon: '/assets/items/doran-shield.png', minLevel: 3 },
} as const;
export type IoniaGear = keyof typeof IONIA_GEAR;
export const IONIA_GEAR_IDS = Object.keys(IONIA_GEAR) as IoniaGear[];
export type IoniaGearSlot = typeof IONIA_GEAR[IoniaGear]['slot'];
export const IONIA_GEAR_SLOTS=[...new Set(IONIA_GEAR_IDS.map(id=>IONIA_GEAR[id].slot))];
type GearLoadout=Pick<PlayerSaveData,'ioniaGear'|'ioniaGearStored'>;
export function equippedGearInSlot(owned:GearLoadout['ioniaGear'],slot:IoniaGearSlot):IoniaGear|undefined {
  return IONIA_GEAR_IDS.find(id=>IONIA_GEAR[id].slot===slot&&owned?.[id]===true);
}
export function isIoniaGearEquipped(owned:GearLoadout['ioniaGear'],id:IoniaGear):boolean {
  return equippedGearInSlot(owned,IONIA_GEAR[id].slot)===id;
}
/** Migrate older saves with multiple equipped items into one slot per category, retaining all ownership. */
export function normalizeIoniaGearLoadout(s:GearLoadout):void {
  if(!s.ioniaGear&&!s.ioniaGearStored)return;
  const equipped={...s.ioniaGear},stored={...s.ioniaGearStored};
  for(const id of IONIA_GEAR_IDS){
    if(equipped[id]&&equippedGearInSlot(equipped,IONIA_GEAR[id].slot)!==id){equipped[id]=false;stored[id]=true;}
    if(equipped[id])stored[id]=false;
  }
  s.ioniaGear=equipped;s.ioniaGearStored=stored;
}
/** Purchase/explicit equip replaces the same slot only; prior item returns to the bag. */
export function equipIoniaGear(s:GearLoadout,id:IoniaGear):IoniaGear|undefined {
  normalizeIoniaGearLoadout(s);
  const slot=IONIA_GEAR[id].slot,previous=equippedGearInSlot(s.ioniaGear,slot);
  if(previous&&previous!==id){
    s.ioniaGear={...s.ioniaGear,[previous]:false};
    s.ioniaGearStored={...s.ioniaGearStored,[previous]:true};
  }
  s.ioniaGear={...s.ioniaGear,[id]:true};
  s.ioniaGearStored={...s.ioniaGearStored,[id]:false};
  return previous===id?undefined:previous;
}
export const DORAN_BLADE_DESCRIPTION = '+10 Công kích · +2,5% Hút máu toàn phần. Tính cả sát thương vào khiên, bù nhìn và sát thương dư, không tính kết liễu tức thì.';
export const DORAN_RING_RESTORE=3;
export const DORAN_RING_INTERVAL=5;
export const DORAN_RING_DESCRIPTION='+10 Sức mạnh phép thuật. Gây sát thương kích hoạt hồi 3 MP sau 5 giây; không cộng dồn hoặc kéo dài thời gian.';
export const DORAN_SHIELD_DESCRIPTION = 'Mỗi 1% máu đã mất giảm 1 sát thương vật lý/phép hoặc 0,5 sát thương chuẩn mỗi đòn. Tối đa 40% sát thương vật lý/phép và 20% sát thương chuẩn sau phòng thủ, trước khiên. Không giảm sát thương kết liễu.';
export const getIoniaGearIcon = (id:IoniaGear):string => IONIA_GEAR[id].icon;

export function getDoranShieldReduction(damage:number,hp:number,maxHp:number,trueDamage:boolean):number {
  if (!Number.isFinite(damage) || damage<=0 || !Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp<=0) return 0;
  const missingPercent = Math.floor(Math.max(0,Math.min(100,(1-hp/maxHp)*100))+1e-9);
  // Damage in the engine resolves to whole HP; floor so the cap is never exceeded.
  return Math.floor(Math.min(missingPercent * (trueDamage?.5:1),damage * (trueDamage?.2:.4)));
}

export function ioniaGearBonus(owned?: PlayerSaveData['ioniaGear']) {
  return { attack: isIoniaGearEquipped(owned,'doranBlade') ? IONIA_GEAR.doranBlade.attack : 0, defense: 0, magicPower: isIoniaGearEquipped(owned,'doranRing') ? IONIA_GEAR.doranRing.magicPower : 0, omnivamp: isIoniaGearEquipped(owned,'doranBlade') ? IONIA_GEAR.doranBlade.omnivamp : 0 };
}

/** Omnivamp uses resolved damage after mitigation, before shield and HP caps. */
export function getOmnivampHeal(resolvedDamage:number,hp:number,maxHp:number,ratio:number):number {
  if (!Number.isFinite(resolvedDamage)||!Number.isFinite(hp)||!Number.isFinite(maxHp)||!Number.isFinite(ratio)||hp<=0||resolvedDamage<=0||ratio<=0) return 0;
  return Math.max(0,Math.min(maxHp-hp,resolvedDamage*ratio));
}

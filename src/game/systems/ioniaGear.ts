import type { PlayerSaveData } from '../types';

export const IONIA_GEAR = {
  doranBlade: { title: 'Kiếm Doran', cost: 450, slot: 'starter', attack: 10, defense: 0, merchant: 'merchant_irelia', icon: '/assets/items/doran-blade.png', minLevel: 3, omnivamp: 0.025 },
  doranRing: { title: 'Nhẫn Doran', cost: 450, slot: 'starter', attack: 0, defense: 0, magicPower: 10, merchant: 'merchant_arelia', icon: '/assets/items/doran-ring.png', minLevel: 3 },
  doran: { title: 'Khiên Doran', cost: 450, slot: 'starter', attack: 0, defense: 3, merchant: 'merchant_shen', icon: '/assets/items/doran-shield.png', minLevel: 3 },
  boots: { title: 'Giày thường', cost: 400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 10, merchant: 'merchant_hayun', icon: '/assets/items/boots.png', minLevel: 3 },
  bootsGlutton: { title: 'Giày Phàm Ăn', cost: 1400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 25, merchant: 'merchant_hayun', icon: '/assets/items/boots-glutton.png', minLevel: 10 },
  bootsInsight: { title: 'Giày Khai Sáng', cost: 1400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 25, merchant: 'merchant_hayun', icon: '/assets/items/boots-insight.png', minLevel: 10 },
  bootsAgility: { title: 'Giày Nhanh Nhẹn', cost: 1400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 25, merchant: 'merchant_hayun', icon: '/assets/items/boots-agility.png', minLevel: 10 },
  bootsImmortal: { title: 'Giày Bất Tử', cost: 1400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 25, merchant: 'merchant_hayun', icon: '/assets/items/boots-immortal.png', minLevel: 10 },
  bootsSilver: { title: 'Giày Bạc', cost: 1400, slot: 'boots', attack: 0, defense: 0, moveSpeed: 30, merchant: 'merchant_hayun', icon: '/assets/items/boots-silver.png', minLevel: 10 },
  scythe: { title: 'Lưỡi hái', cost: 650, slot: 'advanced', attack: 15, defense: 0, merchant: 'merchant_irelia', icon: '/assets/items/scythe.png', minLevel: 10, monsterGold: 4, bossGold: 12 },
  darkSeal: { title: 'Phong ấn hắc ám', cost: 650, slot: 'advanced', attack: 0, defense: 0, magicPower: 15, maxHp: 50, merchant: 'merchant_arelia', icon: '/assets/items/dark-seal.png', minLevel: 10 },
  doranHelmet: { title: 'Mũ Doran', cost: 650, slot: 'advanced', attack: 0, defense: 10, maxHp: 100, merchant: 'merchant_shen', icon: '/assets/items/doran-helmet.png', minLevel: 10 },
} as const;
export type IoniaGear = keyof typeof IONIA_GEAR;
export const UPGRADED_BOOTS = ['bootsGlutton','bootsInsight','bootsAgility','bootsImmortal','bootsSilver'] as const;
export type UpgradedBoots=typeof UPGRADED_BOOTS[number];
export function isUpgradedBoots(id:IoniaGear):id is UpgradedBoots{return (UPGRADED_BOOTS as readonly string[]).includes(id);}
export const BOOTS_UPGRADE_COST=1000;
export function ownsBasicBoots(s:Pick<PlayerSaveData,'ioniaGear'|'ioniaGearStored'>):boolean{return !!(s.ioniaGear?.boots||s.ioniaGearStored?.boots);}
export function gearPurchasePrice(id:IoniaGear,s:Pick<PlayerSaveData,'ioniaGear'|'ioniaGearStored'>):number{return isUpgradedBoots(id)&&ownsBasicBoots(s)?BOOTS_UPGRADE_COST:IONIA_GEAR[id].cost;}
export const IONIA_GEAR_IDS = Object.keys(IONIA_GEAR) as IoniaGear[];
export type IoniaGearSlot = typeof IONIA_GEAR[IoniaGear]['slot'];
export const IONIA_GEAR_SLOT_LABELS:Record<IoniaGearSlot,string>={starter:'Starter',boots:'Giày',advanced:'T2'};
export const IONIA_EQUIPMENT_CAPACITY=6;
export const IONIA_GEAR_SLOTS=[...new Set(IONIA_GEAR_IDS.map(id=>IONIA_GEAR[id].slot))];
type GearLoadout=Pick<PlayerSaveData,'ioniaGear'|'ioniaGearStored'|'darkSealStacks'>;
export function equippedGearInSlot(owned:GearLoadout['ioniaGear'],slot:IoniaGearSlot):IoniaGear|undefined {
  return IONIA_GEAR_IDS.find(id=>IONIA_GEAR[id].slot===slot&&owned?.[id]===true);
}
export function equippedGearCount(owned:GearLoadout['ioniaGear']):number {
  return IONIA_GEAR_SLOTS.filter(slot=>equippedGearInSlot(owned,slot)!==undefined).length;
}
export function canEquipIoniaGear(owned:GearLoadout['ioniaGear'],id:IoniaGear):boolean{
  const slot=IONIA_GEAR[id].slot;
  if(slot==='boots'||equippedGearInSlot(owned,slot))return true;
  return IONIA_GEAR_SLOTS.filter(s=>s!=='boots'&&equippedGearInSlot(owned,s)!==undefined).length<IONIA_EQUIPMENT_CAPACITY-1;
}
export function equipmentDisplaySlots(owned:GearLoadout['ioniaGear']):(IoniaGearSlot|undefined)[]{
  // Five general slots and a permanently reserved shoe slot.
  const active=IONIA_GEAR_SLOTS.filter(slot=>slot!=='boots'&&equippedGearInSlot(owned,slot)!==undefined);
  return [...Array.from({length:IONIA_EQUIPMENT_CAPACITY-1},(_,i)=>active[i]),'boots'];
}
export function isIoniaGearEquipped(owned:GearLoadout['ioniaGear'],id:IoniaGear):boolean {
  return equippedGearInSlot(owned,IONIA_GEAR[id].slot)===id;
}
/** Migrate older saves with multiple equipped items into one slot per category, retaining all ownership. */
export function normalizeIoniaGearLoadout(s:GearLoadout):void {
  if(!s.ioniaGear?.darkSeal&&!s.ioniaGearStored?.darkSeal)delete s.darkSealStacks;
  else s.darkSealStacks=sanitizeDarkSealStacks(s.darkSealStacks);
  if(!s.ioniaGear&&!s.ioniaGearStored)return;
  const equipped={...s.ioniaGear},stored={...s.ioniaGearStored};
  const used=new Set<IoniaGearSlot>();
  for(const id of IONIA_GEAR_IDS){
    if(!equipped[id])continue;
    const slot=IONIA_GEAR[id].slot;
    if(used.has(slot)||(slot!=='boots'&&[...used].filter(s=>s!=='boots').length>=IONIA_EQUIPMENT_CAPACITY-1)){equipped[id]=false;stored[id]=true;}
    else{used.add(slot);stored[id]=false;}
  }
  s.ioniaGear=equipped;s.ioniaGearStored=stored;
}
/** Purchase/explicit equip replaces the same slot only; prior item returns to the bag. */
export function equipIoniaGear(s:GearLoadout,id:IoniaGear):IoniaGear|undefined {
  normalizeIoniaGearLoadout(s);
  if(!canEquipIoniaGear(s.ioniaGear,id))return undefined;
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
export const DORAN_SHIELD_DESCRIPTION = '+3 Giáp · +3 Kháng phép. Mỗi 1% máu đã mất giảm 1 sát thương vật lý/phép hoặc 0,5 sát thương chuẩn mỗi đòn. Tối đa 40% sát thương vật lý/phép và 20% sát thương chuẩn sau phòng thủ, trước khiên. Không giảm sát thương kết liễu.';
export const BOOTS_DESCRIPTION='+10 Tốc độ di chuyển. Chỉ trang bị một đôi giày, không tăng tốc lướt hoặc lực nhảy.';
export const SCYTHE_DESCRIPTION=`+15 Công kích. Hạ quái nhận thêm 1–4 vàng; hạ boss 3–12 vàng, theo chênh cấp player và cấp gốc mục tiêu (0–1 cấp: tối đa; 2–3: 75%; 4–5: 50%; từ 6 cấp: 25%). Tối đa một Lưỡi hái được trang bị.`;
export const DARK_SEAL_MAX_STACKS=60;
export const DARK_SEAL_DESCRIPTION='+15 SMPT · +50 HP. Hạ quái +0,5 SMPT, hạ boss +1,5 SMPT (tối đa +30 SMPT). Gỡ giữ stack nhưng không cộng chỉ số; tử vong, bán hoặc thả mất toàn bộ stack.';
export function sanitizeDarkSealStacks(value:unknown):number {
  return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(DARK_SEAL_MAX_STACKS,Math.floor(value))):0;
}
export function grantDarkSealKill(s:GearLoadout,boss:boolean):number {
  if(!isIoniaGearEquipped(s.ioniaGear,'darkSeal'))return 0;
  const before=sanitizeDarkSealStacks(s.darkSealStacks);
  s.darkSealStacks=Math.min(DARK_SEAL_MAX_STACKS,before+(boss?3:1));
  return (s.darkSealStacks-before)/2;
}
export function loseDarkSealStacks(s:GearLoadout):boolean {
  if(!s.darkSealStacks)return false;
  s.darkSealStacks=0;return true;
}
export const DORAN_HELMET_DESCRIPTION='+10 Giáp · +10 Kháng phép · +100 HP. Mỗi lần nhận sát thương thực sự +0,5 Giáp và Kháng phép (tối đa +15 mỗi loại), hồi nội tại 0,5 giây. Sau 6 giây không nhận sát thương, giảm dần nhanh hơn về 0 trong 2 giây. Sát thương chuẩn kích hoạt nhưng không bị giảm bởi chống chịu. Dùng chung ô T2.';
export function getGearDescription(id:IoniaGear):string {
  switch(id){
    case 'doran':return DORAN_SHIELD_DESCRIPTION;
    case 'doranBlade':return DORAN_BLADE_DESCRIPTION;
    case 'doranRing':return DORAN_RING_DESCRIPTION;
    case 'boots':return BOOTS_DESCRIPTION;
    case 'bootsGlutton':return '+25 Tốc độ di chuyển · +3% hút máu toàn phần; hạ địch thêm 2% trong 2,5 giây, chỉ làm mới thời gian. Nâng từ Giày thường: 1.000 vàng; mua thẳng: 1.400 vàng.';
    case 'bootsInsight':return '+25 Tốc độ di chuyển · giảm 5% hồi chiêu Q/W/E/R; giảm 5% lượng vàng rơi khi tử vong. Nâng từ Giày thường: 1.000 vàng; mua thẳng: 1.400 vàng.';
    case 'bootsAgility':return '+25 Tốc độ di chuyển · +22,5% kháng hiệu ứng (giảm thời gian choáng, trói, làm chậm; không giảm hất tung). Nâng từ Giày thường: 1.000 vàng; mua thẳng: 1.400 vàng.';
    case 'bootsImmortal':return '+25 Tốc độ di chuyển · kỹ năng +5% sát thương lên unit thường, +6% lên boss; hạ unit/boss thêm 2%/4% sát thương kỹ năng trong 2,5 giây, không cộng dồn. Nâng từ Giày thường: 1.000 vàng; mua thẳng: 1.400 vàng.';
    case 'bootsSilver':return '+30 Tốc độ di chuyển · +8% độ cao nhảy. Nâng từ Giày thường: 1.000 vàng; mua thẳng: 1.400 vàng.';

    case 'scythe':return SCYTHE_DESCRIPTION;
    case 'darkSeal':return DARK_SEAL_DESCRIPTION;
    case 'doranHelmet':return DORAN_HELMET_DESCRIPTION;
  }
}
export function getEquippedMoveSpeedBonus(owned?:PlayerSaveData['ioniaGear']):number {
  const id=equippedGearInSlot(owned,'boots');
  const gear=id?IONIA_GEAR[id]:undefined;
  return gear&&'moveSpeed' in gear?gear.moveSpeed:0;
}
export const getIoniaGearIcon = (id:IoniaGear):string => IONIA_GEAR[id].icon;

export function getDoranShieldReduction(damage:number,hp:number,maxHp:number,trueDamage:boolean):number {
  if (!Number.isFinite(damage) || damage<=0 || !Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp<=0) return 0;
  const missingPercent = Math.floor(Math.max(0,Math.min(100,(1-hp/maxHp)*100))+1e-9);
  // Damage in the engine resolves to whole HP; floor so the cap is never exceeded.
  return Math.floor(Math.min(missingPercent * (trueDamage?.5:1),damage * (trueDamage?.2:.4)));
}

export function scytheKillGold(owned:PlayerSaveData['ioniaGear'],boss:boolean,playerLevel:number,enemyBaseLevel:number):number {
  if(!isIoniaGearEquipped(owned,'scythe'))return 0;
  const gap=Math.max(0,Math.floor(playerLevel)-Math.floor(enemyBaseLevel));
  const tier=gap<=1?4:gap<=3?3:gap<=5?2:1;
  return Math.max(1,Math.floor((boss?IONIA_GEAR.scythe.bossGold:IONIA_GEAR.scythe.monsterGold)*tier/4));
}

export function ioniaGearBonus(owned?: PlayerSaveData['ioniaGear'],darkSealStacks=0) {
  const sealEquipped=isIoniaGearEquipped(owned,'darkSeal');
  const helmetEquipped=isIoniaGearEquipped(owned,'doranHelmet');
  return { attack: (isIoniaGearEquipped(owned,'doranBlade') ? IONIA_GEAR.doranBlade.attack : 0)+(isIoniaGearEquipped(owned,'scythe')?IONIA_GEAR.scythe.attack:0), defense: (isIoniaGearEquipped(owned,'doran') ? IONIA_GEAR.doran.defense : 0)+(helmetEquipped?IONIA_GEAR.doranHelmet.defense:0), magicPower: (isIoniaGearEquipped(owned,'doranRing') ? IONIA_GEAR.doranRing.magicPower : 0)+(sealEquipped?IONIA_GEAR.darkSeal.magicPower+sanitizeDarkSealStacks(darkSealStacks)/2:0), maxHp:(sealEquipped?IONIA_GEAR.darkSeal.maxHp:0)+(helmetEquipped?IONIA_GEAR.doranHelmet.maxHp:0), omnivamp: (isIoniaGearEquipped(owned,'doranBlade') ? IONIA_GEAR.doranBlade.omnivamp : 0)+(isIoniaGearEquipped(owned,'bootsGlutton')?.03:0) };
}

/** Omnivamp uses resolved damage after mitigation, before shield and HP caps. */
export function getOmnivampHeal(resolvedDamage:number,hp:number,maxHp:number,ratio:number):number {
  if (!Number.isFinite(resolvedDamage)||!Number.isFinite(hp)||!Number.isFinite(maxHp)||!Number.isFinite(ratio)||hp<=0||resolvedDamage<=0||ratio<=0) return 0;
  return Math.max(0,Math.min(maxHp-hp,resolvedDamage*ratio));
}

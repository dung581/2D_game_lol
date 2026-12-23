import type { NpcId, PlayerSaveData } from '../types';
import { IONIA_GEAR, UPGRADED_BOOTS, type IoniaGear } from './ioniaGear';

export const STARTER_QUEST_GOLD = 100;
export const STARTER_QUEST_EXP = 100;
export const STARTER_QUESTS = [
  { id: 'q_starter_hayun', npc: 'merchant_hayun', giver: 'Hayun', item: 'boots', title: 'Bước chân tân thủ', guide: 'Giày thường giúp ngươi di chuyển nhanh hơn; chỉ dùng một ô Giày.' },
  { id: 'q_starter_karma', npc: 'merchant_arelia', giver: 'Karma', item: 'doranRing', title: 'Sức mạnh linh hồn', guide: 'Nhẫn Doran tăng sức mạnh phép thuật và giúp hồi Mana khi gây sát thương.' },
  { id: 'q_starter_shen', npc: 'merchant_shen', giver: 'Shen', item: 'doran', title: 'Thế thủ đầu tiên', guide: 'Khiên Doran tăng giáp và kháng phép, giảm sát thương khi ngươi thấp máu.' },
  { id: 'q_starter_irelia', npc: 'merchant_irelia', giver: 'Irelia', item: 'doranBlade', title: 'Lưỡi kiếm khởi hành', guide: 'Kiếm Doran tăng công kích và hút máu toàn phần khi gây sát thương.' },
] as const satisfies readonly { id: string; npc: NpcId; giver: string; item: IoniaGear; title: string; guide: string }[];

export type StarterQuest = typeof STARTER_QUESTS[number];
export type StarterQuestId = StarterQuest['id'];
export function cleanStarterQuestIds(value: unknown): StarterQuestId[] {
  return Array.isArray(value) ? STARTER_QUESTS.map(q=>q.id).filter(id=>value.includes(id)) : [];
}
export const starterQuestForNpc=(npc: NpcId)=>STARTER_QUESTS.find(q=>q.npc===npc);
export const starterQuestForItem=(item:IoniaGear)=>STARTER_QUESTS.find(q=>q.item===item);
type State=Pick<PlayerSaveData,'questAcceptedIds'|'starterQuestCompletedIds'|'ioniaGear'|'ioniaGearStored'>;
export function starterQuestDone(s:Pick<State,'starterQuestCompletedIds'>,q:StarterQuest):boolean {
  return cleanStarterQuestIds(s.starterQuestCompletedIds).includes(q.id);
}
export function ownsStarterQuestItem(s:State,q:StarterQuest):boolean {
  const owns=(id:IoniaGear)=>s.ioniaGear?.[id]===true||s.ioniaGearStored?.[id]===true;
  // Existing players with upgraded footwear already know how to use the shoe slot.
  return owns(q.item)||(q.item==='boots'&&UPGRADED_BOOTS.some(owns));
}
export function starterQuestInstruction(q:StarterQuest):string {
  const gear=IONIA_GEAR[q.item];
  return `${q.guide} Mở cửa hàng và mua ${gear.title} (${gear.cost} vàng, cấp ${gear.minLevel}+). Thưởng: ${STARTER_QUEST_GOLD} vàng + ${STARTER_QUEST_EXP} EXP. Ba món Doran chỉ dùng chung một ô Starter.`;
}
export function starterQuestDialogue(s:State,npc:NpcId):string|undefined {
  const q=starterQuestForNpc(npc);
  if(!q)return;
  if(starterQuestDone(s,q))return `Ngươi đã hoàn thành nhiệm vụ ${q.title}. Hãy mở cửa hàng nếu cần thêm trang bị.`;
  if(s.questAcceptedIds?.includes(q.id))return starterQuestInstruction(q);
}

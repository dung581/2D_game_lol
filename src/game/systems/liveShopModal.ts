import type { ActiveModalType } from '../../components/GameModals';

export type ShopModal = Extract<ActiveModalType, 'NPC_MERCHANT' | 'NPC_SHEN' | 'NPC_IRELIA' | 'NPC_HAYUN'>;
const shopChecks = {
  NPC_HAYUN: 'canOpenHayunShop',
  NPC_SHEN: 'canOpenShenShop',
  NPC_IRELIA: 'canOpenIreliaShop',
  NPC_MERCHANT: 'canOpenAreliaShop',
} as const;
type ShopAccess = Record<typeof shopChecks[ShopModal], () => boolean>;

export function isShopModal(modal: ActiveModalType): modal is ShopModal {
  return modal !== null && Object.hasOwn(shopChecks, modal);
}

/** Existing engine predicates enforce each merchant's range, quest and combat rules. */
export function canKeepShopOpen(modal: ShopModal, access: ShopAccess | null | undefined): boolean {
  return access?.[shopChecks[modal]]() ?? false;
}

export function nearbyShopModal(access: ShopAccess | null | undefined): ShopModal | null {
  return (Object.keys(shopChecks) as ShopModal[]).find(modal => canKeepShopOpen(modal, access)) ?? null;
}

export function modalBlocksGameplay(modal: ActiveModalType, loading: boolean): boolean {
  return loading || (modal !== null && !isShopModal(modal));
}

export function guardedShopTrade<T>(modal: ActiveModalType, access: ShopAccess | null | undefined, trade: () => T): T | {ok:false; message:string} {
  return isShopModal(modal) && canKeepShopOpen(modal, access)
    ? trade() : {ok:false,message:'Hãy đứng cạnh đúng cửa hàng và ngoài giao chiến.'};
}

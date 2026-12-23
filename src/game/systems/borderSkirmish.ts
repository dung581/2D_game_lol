// The border is a single campaign encounter, not a repeatable kill counter.
// Each assigned patrol is credited by spawn slot even if defeated before Irelia's briefing.
export const BORDER_REGION = 'ionia_border_gate' as const;
export const BORDER_QUEST = 'q_ionia_border_gate';
export const BORDER_PATROL_COUNT = 7;
export const BORDER_BRIEFING = 'Trinh sát Noxus đã vượt biên. Hãy dọn đủ bảy tên ở ba chốt dọc đường để mở cổng sang Noxus.';
export const BORDER_FINISHED = 'Cổng biên giới đã an toàn. Đường tới Pháo Đài Noxus đã mở.';

export function cleanBorderWaveKills(value: unknown): number[] {
  return Array.isArray(value)
    ? [...new Set(value.filter(i => Number.isInteger(i) && i >= 0 && i < BORDER_PATROL_COUNT))]
    : [];
}

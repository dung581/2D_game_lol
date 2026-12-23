import type { ChampionKind } from '../types';

export interface PreviewClip { id: string; label: string; duration: number }
const clip = (id: string, label: string, duration = 1): PreviewClip => ({ id,label,duration });
const basic = [clip('idle','Đứng'),clip('run','Chạy'),clip('jump','Nhảy'),clip('hurt','Trúng đòn',.48),clip('defeat','Ngã gục',.8)];
const skills = [clip('q','Q',.5),clip('w','W',.7),clip('e','E',.5),clip('r','R',1.12)];
export const ANIMATION_CLIPS: Record<ChampionKind,readonly PreviewClip[]> = {
  yasuo:[...basic, clip('basic_attack_1','Đánh thường 1',.45),clip('basic_attack_2','Đánh thường 2',.45),
    clip('q_skill','Q',.45),clip('w_skill','W',.45),clip('e_skill','E',.45),clip('eq_combo','E + Q',.56),
    clip('r','R · toàn bộ',.96),...([1,2,3,4].map(n=>clip('r_'+n,'R'+n,.37))),
    clip('q3_aura','Aura Q3',1.5),clip('q3_tornado','Lốc Q3',.65),clip('wind_wall','Tường Gió',1.5)],
  yone:[...basic,clip('slashLeft','Đánh trái',.36),clip('slashRight','Đánh phải',.36),
    clip('qLeft','Q1',.36),clip('qRight','Q2',.36),clip('q3','Q3',.46),clip('w','W',.46),clip('eStart','E · Xuất hồn',.24),
    clip('eBack','E · Nhập xác',.9),clip('r','R',1.12),clip('spirit','Linh hồn',1.2)],
  zed:[...basic,clip('basic','Đánh thường',.26),...['q','w','e','r'].map(id=>clip(id,id.toUpperCase(),.24))],
  karma:[...basic,clip('basic','Đánh thường',.5),...skills,clip('mantra','Mantra',1.6)],
  shen:[...basic,clip('basic','Đánh thường 1',.5),clip('shenBasic2','Đánh thường 2',.5),clip('shenIdleQ','Đứng · Q cường hóa'),clip('shenRunQ','Chạy · Q cường hóa'),clip('q','Q',.5),clip('w','W',1.75),clip('e','E',.5),clip('r','R',3),clip('empowered','Q · Đánh thường 1',.5),clip('shenEmpowered2','Q · Đánh thường 2',.5)],
  irelia:[...basic,clip('basicDown','Chém xuống',.3),clip('basicUp','Chém lên',.3),clip('q','Q',.45),clip('w','W · Gồng',2.75),clip('e','E · Tư thế',.5),clip('r','R',1.12)],
};
export function getDevAnimation(champion: ChampionKind, id: string) { return ANIMATION_CLIPS[champion].find(clip => clip.id === id); }

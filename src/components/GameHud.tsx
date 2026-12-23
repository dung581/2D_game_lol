import { ZED_ICONS } from '../game/champions/zedAssets';
import {buildQuestJournal} from '../game/systems/questJournal';
import { BOOT_PROC_SECONDS } from '../game/systems/bootEffects';
import { HELMET_HOLD_SECONDS, HELMET_DECAY_SECONDS } from '../game/systems/doranHelmet';
import { Q3_STUN_DURATION } from '../game/systems/combat';
import { IONIA_GEAR, isIoniaGearEquipped, sanitizeDarkSealStacks, DARK_SEAL_MAX_STACKS } from '../game/systems/ioniaGear';
import { GameVersionLabel } from './GameVersionLabel';
import { MANA_POTION_ICON_SRC, sanitizeManaPotionPercent, MANA_POTION_SECONDS } from '../game/systems/bagItems';
import { SkillResourceCost, type SkillResourceCostValue } from './SkillResourceCost';
import { championSkillCost, RESOURCE_STYLE, resourceStyle, type ResourceMeter } from '../game/systems/combatResource';
import type { CombatSkill } from '../game/types';
import { SHEN_R_CHANNEL_SECONDS, SHEN_E_TAUNT_SECONDS } from '../game/champions/shenKit';
import { TAUNT_ICON } from '../game/systems/shenTauntVisual';
import { IRELIA_PASSIVE_SECONDS } from '../game/champions/ireliaPassive';
import { AIRBORNE_ICON, STUN_ICON } from '../game/systems/stunBirds';
import { Link2, Map as MapIcon, Pause, ScrollText } from 'lucide-react';
import React, { useRef } from 'react';
import { HudSnapshot } from '../game/types';
import {
  CHAMPION_NAMES, CHAMPION_PASSIVES, CHAMPION_PORTRAITS, KARMA_ICONS, LAST_BREATH_ICON_SRC, PORO_POTION_ICON_SRC, IRELIA_ICONS, SHEN_ICONS,
  SWEEPING_BLADE,
} from '../game/worldData';
import { ALLY_CHAMPION_SKILLS, IRELIA_W_MAX_HOLD, SHEN_Q_EMPOWER_STACKS, isPlayableIonianAlly } from '../game/champions/ioniaAlliesCombat';
import { YONE_ASSETS, YONE_RECALL_MAX_DURATION, YONE_SPIRIT_DURATION } from '../game/yone';
import { YONE_W_SHIELD_DURATION } from '../game/champions/yoneWShield';
import { KARMA_MANTRA_HOLD_SECONDS } from '../game/champions/karmaPassive';
import { MobileMovePad, useShowTouchControls, WildRiftCombatCluster } from './MobileControls';

const NPC_PROMPT_BUTTON = "pointer-events-auto min-h-11 border border-amber-400/80 bg-[#090f1c]/95 px-4 py-2 text-center text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer";
const YASUO_Q3_ICON = '/assets/aistudio/image_748dc827.png';
const YONE_Q3_ICON = `${YONE_ASSETS}/q3.png`;

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenMap: () => void;
  onOpenStats: () => void;
  onOpenQuestLog: () => void;
  onOpenNearbyShop: () => void;
  onTriggerSkill: (skill: 'Q' | 'W' | 'E' | 'R' | 'HP' | 'MP' | 'INTERACT') => void;
  onCycleTarget?: () => void;
  onTouchKey: (code: string, down: boolean) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onPause,
  onOpenMap,
  onOpenStats,
  onOpenQuestLog,
  onOpenNearbyShop,
  onTriggerSkill,
  onCycleTarget,
  onTouchKey,
}) => {
  const mantraSeconds = hud.champion === 'karma' ? hud.allyChampion?.karmaMantraTimer ?? 0 : 0;
  const shenRRemaining = hud.champion === 'shen' ? hud.allyChampion?.shenRRemaining ?? 0 : 0;
  const ireliaWRemaining = hud.champion === 'irelia' ? hud.allyChampion?.ireliaWHoldRemaining ?? 0 : 0;
  const mantraActive = mantraSeconds > 0;
  const mantraLock = mantraActive ? 'R đang khóa. Dùng chiêu cường hóa hoặc đợi hết thời gian để R bắt đầu hồi.' : undefined;
  const isYone = hud.champion === 'yone';
  const q3Icon = isYone ? YONE_Q3_ICON : YASUO_Q3_ICON;
  const q3Seconds = (hud.champion === 'yasuo' || isYone) && hud.qStacks >= 2 && hud.qStackTimer > 0
    ? getStatusSeconds(hud.qStackTimer)
    : 0;
  const allyChamp = isPlayableIonianAlly(hud.champion) ? hud.champion : null;
  const portraitRingColor = allyChamp
    ? ALLY_CHAMPION_SKILLS[allyChamp].accent
    : isYone ? '#fb7185' : '#2dd4bf';
  const potionUnlocked = hud.firstPotionGranted || hud.isDevMode;
  const spiritActive = hud.yoneSpiritTimer !== null;
  const recallActive = hud.yoneRecallTimer !== null;
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));
  const statusTimer = hud.yoneRecallTimer ?? hud.yoneSpiritTimer;
  const activeBoss = hud.activeBoss;
  const showTouchControls = useShowTouchControls();
  const pendingQuests=buildQuestJournal(hud).pending.length;

  const bossCard = (compact:boolean) => activeBoss && (
            <div key={activeBoss.uid} data-enemy-card={compact ? 'mobile' : 'desktop'} className={`bg-[#090f1c]/92 border border-rose-500/60 px-2 py-1.5 ${compact?'w-full':'w-48 lg:w-64'}`}>
              <div className="mb-1"><VitalCaption boss label={<>{activeBoss.name}{activeBoss.level !== undefined && <span className="ml-1 text-amber-300">Lv.{activeBoss.level}</span>}</>}
                value={<>{activeBoss.isDummy ? '∞/∞' : `${Math.ceil(activeBoss.hp)}/${Math.ceil(activeBoss.maxHp)}`}{activeBoss.shield > 0 && <span className="ml-1 text-white">+{Math.ceil(activeBoss.shield)}</span>}</>} /></div>
              <HealthBar hp={activeBoss.hp} maxHp={activeBoss.maxHp} shield={activeBoss.shield} executeReady={activeBoss.yoneExecuteReady} infinite={activeBoss.isDummy} />
              {activeBoss.resource && <CombatResourceBar boss champion={activeBoss.champion} resource={activeBoss.resource} />}
              {activeBoss.devGear&&<div data-dev-bot-gear="" className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                {activeBoss.devGear.map(id=><img key={id} title={IONIA_GEAR[id].title} alt={IONIA_GEAR[id].title} src={IONIA_GEAR[id].icon} className="size-5 border border-slate-700 object-contain"/>)}
                <span className="flex items-center gap-0.5 text-rose-300"><img src={PORO_POTION_ICON_SRC} alt="HP" className="size-4"/>{activeBoss.hpPotions}</span>
                {activeBoss.resource?.kind==='mana'&&<span className="flex items-center gap-0.5 text-sky-300"><img src={MANA_POTION_ICON_SRC} alt="MP" className="size-4"/>{activeBoss.mpPotions}</span>}
              </div>}
              {(activeBoss.isDummy || activeBoss.champion || activeBoss.hpPotionRegenTimer > 0 || activeBoss.shield > 0 ||
                activeBoss.yoneSpiritTimer !== null || activeBoss.markedByETimer > 0 || (activeBoss.tauntRemaining??0)>0 || activeBoss.crowdControl) && (
                <div className="mt-1 flex min-h-6 flex-wrap items-center gap-1" aria-label="Trạng thái kẻ địch">
                  {activeBoss.isDummy && (
                    <StatusTooltip label="Bù nhìn bất tử" detail="Máu vô hạn; dùng để luyện đòn đánh và kỹ năng.">
                      <span className="flex h-6 w-6 items-center justify-center border border-amber-600/70 bg-amber-950/80 text-sm font-bold text-amber-300">∞</span>
                    </StatusTooltip>
                  )}
                  {activeBoss.champion && (
                  <PassiveStatus champion={activeBoss.champion} cd={activeBoss.passiveCd} maxCd={activeBoss.champion === 'shen' ? 10 : 0} shieldWindow={activeBoss.yoneShieldTimer} shield={activeBoss.shield} />
                  )}
                  {(activeBoss.mpPotionRegen??0)>0&&<TimedStatusIcon src={MANA_POTION_ICON_SRC} remaining={activeBoss.mpPotionRegen!} maxDuration={6} title="Bình hồi năng lượng" description="Hồi MP trong 6 giây." borderClass="border-sky-500/70"/>}
                  {activeBoss.hpPotionRegenTimer > 0 && (
                    <TimedStatusIcon
                      src={PORO_POTION_ICON_SRC}
                      remaining={activeBoss.hpPotionRegenTimer}
                      maxDuration={activeBoss.hpPotionRegenMaxDuration}
                      title="Bình máu Poro của địch"
                      description="Hồi 8% HP tối đa trong 6 nhịp, mỗi giây một nhịp."
                      borderClass="border-emerald-700"
                    />
                  )}
                  {activeBoss.champion === 'yone' && activeBoss.shield > 0 && (
                    <TimedStatusIcon
                      src={`${YONE_ASSETS}/w.png`}
                      remaining={activeBoss.yoneShieldTimer}
                      maxDuration={2}
                      title="Khiên Yone"
                      description="Hấp thụ sát thương cho đến khi hết hiệu lực."
                      borderClass="border-rose-700"
                    />
                  )}
                  {activeBoss.yoneSpiritTimer !== null && (
                    <TimedStatusIcon
                      src={`${YONE_ASSETS}/e-start.png`}
                      remaining={activeBoss.yoneSpiritTimer}
                      maxDuration={activeBoss.yoneSpiritMaxDuration}
                      title="Yone xuất hồn"
                      description="Yone đang ở dạng linh hồn; hết thời gian sẽ trở về bóng."
                      borderClass="border-rose-700"
                    />
                  )}
                  {activeBoss.champion === 'shen' && (activeBoss.shenRRemaining ?? 0) > 0 && (
                    <TimedStatusIcon src={SHEN_ICONS.r} remaining={activeBoss.shenRRemaining!}
                      maxDuration={SHEN_R_CHANNEL_SECONDS} title="Shen địch đang vận R"
                      description="Vận sức Nhất Thống để dịch chuyển." borderClass="border-violet-300/80" precision={1} />
                  )}
                  {activeBoss.markedByETimer > 0 && (
                    <TimedStatusIcon
                      src="/assets/aistudio/image_a2c359c0.png"
                      remaining={activeBoss.markedByETimer}
                      maxDuration={SWEEPING_BLADE.markDuration}
                      title="Đang bị Yasuo đánh dấu E"
                      description="Yasuo chưa thể lướt E qua mục tiêu này lần nữa."
                      borderClass="border-amber-600"
                    />
                  )}
                  {(activeBoss.tauntRemaining??0)>0 && <TimedStatusIcon src={TAUNT_ICON} remaining={activeBoss.tauntRemaining!} maxDuration={activeBoss.tauntMaxDuration??SHEN_E_TAUNT_SECONDS} title="Khiêu khích" description="Bị buộc đánh thường vào Shen." borderClass="border-orange-500/70" precision={1} />}
                  {activeBoss.crowdControl === 'stunned' ? (
                    <StatusTooltip
                      label="Choáng"
                      detail={activeBoss.stunRemaining && activeBoss.stunRemaining > 0
                        ? `Kẻ địch không thể hành động. Còn ${getStatusTenths(activeBoss.stunRemaining)} giây.`
                        : 'Kẻ địch bị choáng đến khi chạm đất.'}
                    >
                      <span className="relative block h-6 w-7 overflow-hidden border border-violet-400/80 bg-violet-950">
                        <img src={STUN_ICON} alt="" className="h-full w-full object-contain" />
                        <CooldownClock cd={activeBoss.stunRemaining??0} maxCd={activeBoss.stunMaxDuration??activeBoss.stunRemaining??0} />
                        <StatusCountdownBadge remaining={activeBoss.stunRemaining ?? 0} precision={1} />
                      </span>
                    </StatusTooltip>
                  ) : activeBoss.crowdControl && (
                    <StatusTooltip
                      label={activeBoss.crowdControl === 'airborne' ? 'Hất tung' : 'Treo trên không'}
                      detail={activeBoss.crowdControl === 'airborne' && (activeBoss.airborneRemaining ?? 0) > 0
                        ? `Kẻ địch bị hất tung. Còn ${getStatusTenths(activeBoss.airborneRemaining ?? 0)} giây.`
                        : 'Kẻ địch đang bị khống chế và không thể tự hành động.'}
                    >
                      <span aria-hidden="true" className="relative grid h-6 w-7 place-items-center overflow-hidden border border-cyan-600/70 bg-cyan-950/80 text-cyan-200">
                        {activeBoss.crowdControl === 'airborne' ? (
                          <>
                            <img src={AIRBORNE_ICON} alt="" className="h-full w-full object-contain" />
                            <CooldownClock cd={activeBoss.airborneRemaining??0} maxCd={Q3_STUN_DURATION} />
                            <StatusCountdownBadge remaining={activeBoss.airborneRemaining ?? 0} precision={1} />
                          </>
                        ) : <><Link2 className="h-4 w-4" /><CooldownClock cd={activeBoss.suspendedRemaining??0} maxCd={activeBoss.suspendedMaxDuration??activeBoss.suspendedRemaining??0} /><StatusCountdownBadge remaining={activeBoss.suspendedRemaining??0} precision={1} /></>}
                      </span>
                    </StatusTooltip>
                  )}
                </div>
              )}
            </div>
          );

  // Bridge integrity is a second meter of the same encounter, not a separate
  // fixed-position overlay. Keep it in normal flow beneath the enemy card.
  const encounterCards = (compact:boolean) => (activeBoss || hud.bridgeEncounter) && (
    <div data-encounter-stack={compact ? 'mobile' : 'desktop'} className={`flex flex-col items-stretch gap-1 ${compact?'w-full':'w-48 lg:w-64'}`}>
      {bossCard(compact)}
      {hud.bridgeEncounter && (
        <div data-bridge-card={compact ? 'mobile' : 'desktop'} className="w-full rounded border border-amber-400/60 bg-[#0b1220]/95 px-2 py-1 text-left text-[10px] text-amber-100">
            <div className="mb-0.5 flex justify-between gap-1">
              <span>Cầu Gió · P{hud.bridgeEncounter.phase}/3</span><strong>{hud.bridgeEncounter.integrity}%</strong>
            </div>
            <div role="meter" aria-label="Độ bền Cầu Gió" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={hud.bridgeEncounter.integrity} className="h-1.5 bg-slate-800">
              <div style={{width:`${hud.bridgeEncounter.integrity}%`}} className={`h-full ${hud.bridgeEncounter.integrity<=30?'bg-red-500':'bg-amber-400'}`} />
            </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Top Row: Player Stats | Boss | Action Icons and Quests (independently anchored so tall quests never push bottom controls off-screen) */}
      <div className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.5rem,env(safe-area-inset-left))] right-[max(0.5rem,env(safe-area-inset-right))] z-20 flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Champion Portrait & Meters */}
        <div className="flex shrink-0 flex-col items-stretch gap-1" data-player-hud-stack>
        <div className="flex shrink-0 items-center gap-2 bg-[#090f1c]/88 border border-slate-700/80 p-2">
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={onOpenStats}
              title={`Xem chỉ số · EXP ${Math.floor(expPct)}%`}
              aria-label={`Xem chỉ số và kỹ năng, EXP ${Math.floor(expPct)}%`}
              className="pointer-events-auto h-10 w-10 rounded-full p-[2px] transition-transform hover:scale-105 hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 sm:h-12 sm:w-12"
              style={{
                background: `conic-gradient(from 180deg, ${portraitRingColor} ${expPct}%, rgba(51,65,85,0.8) ${expPct}% 100%)`,
              }}
            >
              <div className="h-full w-full overflow-hidden rounded-full bg-slate-950">
                <img
                  src={CHAMPION_PORTRAITS[hud.champion]}
                  alt={CHAMPION_NAMES[hud.champion]}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </button>
            <span className="border border-amber-400/50 bg-[#070b14]/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-300 font-mono-num">
              Lv.{hud.level}
            </span>
            {hud.trialRemaining !== undefined && <span data-trial-timer className="border border-amber-500/60 bg-[#14182b] px-1 text-[10px] font-mono-num text-amber-200" title="Thời gian thử tướng">
              {Math.floor(Math.ceil(hud.trialRemaining)/60)}:{String(Math.ceil(hud.trialRemaining)%60).padStart(2,'0')}
            </span>}

          </div>

          <div className="w-28 sm:w-36 md:w-40 space-y-1">
            <div className="space-y-1">
              <VitalCaption label={<>HP{hud.yoneShield > 0 && <span className="ml-1 text-white">+{Math.ceil(hud.yoneShield)}</span>}</>}
                value={`${hud.hp}/${hud.maxHp}`} />
              <HealthBar hp={hud.hp} maxHp={hud.maxHp} shield={hud.yoneShield} executeReady={hud.duelPlayerExecuteReady} />
            </div>
            {hud.resource && <CombatResourceBar champion={hud.champion} resource={hud.resource} />}
            <div className="flex min-h-6 flex-wrap items-center gap-1" aria-label="Trạng thái">
              <PassiveStatus champion={hud.champion} cd={hud.passiveCd} maxCd={hud.passiveMaxCd} shieldWindow={hud.yasuoShieldWindow} shield={hud.yoneShield} ireliaStacks={hud.allyChampion?.ireliaPassiveStacks} ireliaRemaining={hud.allyChampion?.ireliaPassiveRemaining} />
              {(hud.tauntRemaining??0)>0 && <TimedStatusIcon src={TAUNT_ICON} remaining={hud.tauntRemaining!} maxDuration={hud.tauntMaxDuration??SHEN_E_TAUNT_SECONDS} title="Khiêu khích" description="Bị buộc đánh thường vào Shen." borderClass="border-orange-500/70" precision={1} />}
              {isIoniaGearEquipped(hud.ioniaGear,'darkSeal') && <DarkSealStatus stacks={hud.darkSealStacks} />}
              {hud.bootBuff&&<TimedStatusIcon src={IONIA_GEAR[hud.bootBuff.id].icon} remaining={hud.bootBuff.remaining} maxDuration={BOOT_PROC_SECONDS}
                title={IONIA_GEAR[hud.bootBuff.id].title} description={`+${Math.round(hud.bootBuff.bonus*100)}% hiệu ứng khi kết liễu.`} borderClass="border-amber-400/80" precision={1} statusId={hud.bootBuff.id}/>}
              {isIoniaGearEquipped(hud.ioniaGear,'doranHelmet') && <DoranHelmetStatus stacks={hud.doranHelmetStacks} remaining={hud.doranHelmetRemaining??0} />}
              {isIoniaGearEquipped(hud.ioniaGear,'scythe') && (hud.scytheProcGold??0)>0 && <ScytheStatus gold={hud.scytheProcGold!} remaining={hud.scytheProcRemaining??0} />}
              {q3Seconds > 0 && (
                <StatusTooltip label={`Q3 ${CHAMPION_NAMES[hud.champion]}`} detail={`Còn ${q3Seconds} giây để dùng.`}>
                  <span className={`relative block h-6 w-6 overflow-hidden border ${isYone ? 'border-rose-400' : 'border-teal-300'}`}>
                    <img src={q3Icon} alt="" className="h-full w-full object-cover" />
                    <CooldownClock cd={hud.qStackTimer} maxCd={8} />
                    <StatusCountdownBadge remaining={hud.qStackTimer} />
                  </span>
                </StatusTooltip>
              )}
              {isYone && hud.yoneShield > 0 && hud.yoneWShieldTimer > 0 && (
                <TimedStatusIcon
                  src={`${YONE_ASSETS}/w.png`}
                  remaining={hud.yoneWShieldTimer}
                  maxDuration={YONE_W_SHIELD_DURATION}
                  title="Khiên W của Yone"
                  description="Hấp thụ sát thương cho đến khi khiên bị phá hoặc hết thời gian."
                  borderClass="border-rose-700"
                />
              )}
              {ireliaWRemaining > 0 && (
                <TimedStatusIcon
                  src={IRELIA_ICONS.w}
                  remaining={ireliaWRemaining}
                  maxDuration={IRELIA_W_MAX_HOLD}
                  title="Đang gồng W Irelia"
                  description="Thả W để chém hoặc chờ hết thời gian."
                  borderClass="border-sky-300/80"
                  precision={1}
                />
              )}
              {shenRRemaining > 0 && (
                <TimedStatusIcon src={SHEN_ICONS.r} remaining={shenRRemaining}
                  maxDuration={SHEN_R_CHANNEL_SECONDS} title="Shen đang vận R"
                  description="Vận sức Nhất Thống để dịch chuyển." borderClass="border-violet-300/80" precision={1} />
              )}
              {mantraActive && (
                <TimedStatusIcon
                  src={KARMA_ICONS.r}
                  remaining={mantraSeconds}
                  maxDuration={KARMA_MANTRA_HOLD_SECONDS}
                  title="Cường hóa sẵn sàng"
                  description="Dùng Q, W hoặc E để cường hóa trước khi R chuyển sang hồi chiêu."
                  borderClass="border-emerald-400/70"
                />
              )}
              {hud.hpPotionRegenTimer > 0 && (
                <TimedStatusIcon
                  src={PORO_POTION_ICON_SRC}
                  remaining={hud.hpPotionRegenTimer}
                  maxDuration={hud.hpPotionRegenMaxDuration}
                  title="Bình máu Poro"
                  description={`Hồi ${hud.hpPotionHealPercent}% HP tối đa trong 6 nhịp, mỗi giây một nhịp.`}
                  borderClass="border-emerald-700"
                />
              )}
              {(hud.manaPotionRegen??0)>0 && (
                <TimedStatusIcon src={MANA_POTION_ICON_SRC} remaining={hud.manaPotionRegen!}
                  maxDuration={hud.manaPotionRegenMaxDuration??MANA_POTION_SECONDS}
                  title="Bình hồi năng lượng" description={`Hồi ${sanitizeManaPotionPercent(hud.manaPotionHealPercent)}% MP trong 6 nhịp, mỗi giây một nhịp.`} borderClass="border-sky-400/70" />
              )}
              {statusTimer !== null && (
                <TimedStatusIcon
                  src={`${YONE_ASSETS}/${recallActive ? 'e-back' : 'e-start'}.png`}
                  remaining={statusTimer}
                  maxDuration={recallActive ? YONE_RECALL_MAX_DURATION : YONE_SPIRIT_DURATION}
                  title={recallActive ? 'Yone nhập xác' : 'Yone xuất hồn'}
                  description={recallActive ? 'Yone đang được kéo về bóng.' : 'Yone đang ở dạng linh hồn; hết thời gian sẽ trở về bóng.'}
                  borderClass="border-rose-700"
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-300 font-mono-num whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <img src="/assets/icons/money_icon.svg" alt="" className="h-4 w-4" />
                {hud.gold}
              </span>
            </div>
          </div>
        </div>

          <div className="sm:hidden portrait:max-md:block" aria-label="Máu và trạng thái kẻ địch trên điện thoại">
            {encounterCards(true)}
          </div>
        </div>

        {/* Top-Center: stacked encounter meters on desktop and wider landscape screens */}
        <div className="hidden sm:flex portrait:max-md:hidden flex-col items-center max-w-md text-center">
          {encounterCards(false)}
        </div>

        {/* Top-Right: Utility Buttons and Quest List */}
        <div className="pointer-events-auto flex min-w-0 flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:flex-nowrap sm:gap-2">
          <button
            type="button"
            onClick={onOpenMap}
            title="Bản đồ Runeterra (M)"
            className="flex h-10 items-center gap-1.5 border border-slate-700/80 bg-[#090f1c]/90 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer sm:h-11 sm:px-3"
          >
            <MapIcon className="h-4 w-4" />
            <span className="hidden md:inline">Bản Đồ</span>
          </button>
          {!hud.isDevMode && <button type="button" onClick={onOpenQuestLog}
            title={`Nhiệm vụ · Còn ${pendingQuests}`} aria-label={`Nhiệm vụ, còn ${pendingQuests}`}
            className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 hover:border-amber-400 hover:text-amber-300 sm:h-11 sm:w-11">
            <ScrollText aria-hidden="true" className="size-4" />
            {pendingQuests>0 && <span aria-hidden="true" data-quest-badge className="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-600 px-0.5 text-[10px] font-bold leading-4 text-white">{pendingQuests}</span>}
          </button>}
          <button
            type="button"
            onClick={onPause}
            aria-label="Tạm dừng (Esc)"
            className="flex h-10 w-10 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 shrink-0 cursor-pointer sm:h-11 sm:w-11"
          >
            <Pause className="h-4 w-4" />
          </button>
          </div>


        </div>
      </div>

      {/* Transient Zone / Quest Banner */}
      {hud.bannerMessage && (
        <div className="fixed top-20 left-1/2 z-20 -translate-x-1/2 bg-[#090f1c]/90 border border-teal-500/50 px-5 py-1.5 text-center font-display text-sm font-bold tracking-wider text-teal-200 whitespace-nowrap sm:top-24 sm:px-6 sm:py-2 sm:text-base">
          {hud.bannerMessage}
        </div>
      )}

      {/* Bottom Anchored Controls & Prompts (never pushed off-screen by top HUD height) */}
      <div className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] right-[max(0.5rem,env(safe-area-inset-right))] z-20 flex flex-col items-center gap-2">
        {hud.openingHint && !hud.nearbyPrompt && (
          <div className="max-w-xs border border-teal-700/75 bg-[#090f1c]/92 px-3 py-1.5 text-center text-[11px] leading-snug text-slate-100 sm:max-w-md sm:py-2 sm:text-xs sm:[@media(max-height:480px)]:mb-0 sm:[@media(max-height:480px)]:pointer-events-none sm:[@media(max-height:480px)]:fixed sm:[@media(max-height:480px)]:bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:[@media(max-height:480px)]:left-1/2 sm:[@media(max-height:480px)]:-translate-x-1/2 sm:[@media(max-height:480px)]:max-w-[min(320px,calc(100vw-380px))]" aria-live="polite">
            {hud.openingHint}
          </div>
        )}
        {hud.nearbyPrompt && (
          <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onTriggerSkill('INTERACT')}
              className={NPC_PROMPT_BUTTON}
            >
              {hud.nearbyNpcId === 'merchant_arelia' ? '[F] Trò chuyện' : hud.nearbyPrompt}
            </button>
            {(hud.nearbyNpcId === 'merchant_hayun' || hud.nearbyNpcId === 'merchant_shen' || hud.nearbyNpcId === 'merchant_irelia' || (hud.nearbyNpcId === 'merchant_arelia' && (hud.firstPotionGranted || hud.isDevMode))) && (
              <button
                type="button"
                onClick={onOpenNearbyShop}
                className={NPC_PROMPT_BUTTON}
              >
                Cửa hàng <kbd className="ml-1 hidden opacity-75 sm:inline">[P]</kbd>
              </button>
            )}
          </div>
        )}

        {(() => {
          const allySkills = allyChamp ? ALLY_CHAMPION_SKILLS[allyChamp].skills : null;
          const qIcon = allySkills
            ? allySkills[0].icon
            : hud.champion === 'zed'
            ? ZED_ICONS.q
            : hud.qStacks >= 2
            ? q3Icon
            : isYone
            ? `${YONE_ASSETS}/q.png`
            : hud.qStacks === 1
            ? '/assets/aistudio/image_a8f04bfd.png'
            : '/assets/aistudio/image_aae412ae.png';
          const qLabel = allySkills
            ? allySkills[0].label
            : hud.champion === 'zed'
            ? 'Phi Tiêu Sắc Lẻm'
            : isYone ? (hud.qStacks >= 2 ? 'Tử Kiếm Q3' : 'Tử Kiếm') : (hud.qStacks >= 2 ? 'Lốc Xoáy' : 'Bão Kiếm');
          const wIcon = allySkills ? allySkills[1].icon : hud.champion === 'zed' ? ZED_ICONS.w : isYone ? `${YONE_ASSETS}/w.png` : '/assets/aistudio/image_f4f11d62.png';
          const wLabel = allySkills ? allySkills[1].label : hud.champion === 'zed' ? 'Phân Thân Bóng Tối' : isYone ? 'Trảm Hồn' : 'Tường Gió';
          const eIcon = allySkills ? allySkills[2].icon : hud.champion === 'zed' ? ZED_ICONS.e : isYone ? `${YONE_ASSETS}/${spiritActive ? 'e-back' : 'e-start'}.png` : '/assets/aistudio/image_a2c359c0.png';
          const eLabel = allySkills ? allySkills[2].label : hud.champion === 'zed' ? 'Đường Kiếm Bóng Tối' : isYone ? (recallActive ? 'Đang Về' : spiritActive ? 'Nhập Xác' : 'Xuất Hồn') : 'Quét Kiếm';
          const rIcon = allySkills ? allySkills[3].icon : hud.champion === 'zed' ? ZED_ICONS.r : isYone ? `${YONE_ASSETS}/r.png` : LAST_BREATH_ICON_SRC;
          const rLabel = allySkills ? allySkills[3].label : hud.champion === 'zed' ? 'Dấu Ấn Tử Thần' : isYone ? 'Đoạt Mệnh' : 'Trăn Trối';
          const qHighlight = mantraActive || hud.qStacks >= 2 || (hud.champion === 'shen' && (hud.allyChampion?.shenEmpowerStacks ?? 0) > 0);
          const qStacks = hud.champion === 'shen' ? hud.allyChampion?.shenEmpowerStacks : hud.qStacks;
          const maxQStacks = hud.champion === 'shen' ? SHEN_Q_EMPOWER_STACKS : 2;
          const wHighlight = mantraActive || (hud.champion === 'shen' && (hud.allyChampion?.shenDomeTimer ?? 0) > 0);
          const eHighlight = mantraActive || (isYone && spiritActive) || (hud.champion === 'irelia' && (hud.allyChampion?.ireliaERecastRemaining ?? 0) > 0);
          const rHighlight = !mantraActive && hud.rReadyAirborne;
          const hpTitle = potionUnlocked
            ? `Bình máu Poro · Hồi tổng ${hud.hpPotionHealPercent}% HP trong 6 giây · ${hud.hpPotions} bình`
            : 'Ô vật phẩm trống · Gặp Karma ở Làng Cổ Ionia';

          const canUseMp = hud.resource?.kind === 'mana';
          const mpDisabled = !hud.resource || hud.resource.current>=hud.resource.max || !(hud.manaPotions??0) || (hud.manaPotionCooldown??0)>0;
          const costBadge = (skill: CombatSkill): SkillResourceCostValue | undefined => {
            if (!hud.resource || (skill === 'W' && ireliaWRemaining > 0) || (skill === 'R' && mantraActive)) return;
            const amount = championSkillCost(hud.champion, skill, (hud.allyChampion?.ireliaERecastRemaining ?? 0) > 0);
            return amount > 0 ? { kind: hud.resource.kind, amount } : undefined;
          };
          const qCost = costBadge('Q'), wCost = costBadge('W'), eCost = costBadge('E'), rCost = costBadge('R');
          const resourceLock = (cost?: SkillResourceCostValue) => {
            if (!cost || !hud.resource || hud.resource.current >= cost.amount) return;
            return `Không đủ ${RESOURCE_STYLE[cost.kind].label} (${hud.resource.current}/${cost.amount})`;
          };
          const qLock = resourceLock(qCost), wLock = resourceLock(wCost), eLock = resourceLock(eCost);
          const rLock = mantraLock ?? resourceLock(rCost);
          if (showTouchControls) {
            return (
              <div className="flex w-full items-end justify-between gap-2">
                {/* Left thumb zone: joystick (drag left/right, swipe up to jump, pull down + Jump to drop) */}
                <MobileMovePad isYone={isYone} onTouchKey={onTouchKey} />

                {/* Right thumb zone: Wild Rift radial skill arc + Jump + Attack */}
                <WildRiftCombatCluster
                  isYone={isYone}
                  onTouchKey={onTouchKey}
                  onCycleTarget={onCycleTarget}
                  skills={[
                    {
                      hotkey: 'Q',
                      label: qLabel,
                      resourceCost: qCost,
                      disabled: Boolean(qLock),
                      lockReason: qLock,
                      cd: hud.cdQ,
                      maxCd: hud.maxCdQ,
                      highlight: qHighlight,
                      stacks: qStacks,
                      maxStacks: maxQStacks,
                      iconSrc: qIcon,
                      size: 48,
                      right: 112,
                      bottom: 4,
                      onClick: () => onTriggerSkill('Q'),
                    },
                    {
                      hotkey: 'W',
                      label: wLabel,
                      resourceCost: wCost,
                      disabled: Boolean(wLock),
                      lockReason: wLock,
                      cd: hud.cdW,
                      maxCd: hud.maxCdW,
                      highlight: wHighlight,
                      iconSrc: wIcon,
                      size: 48,
                      right: 100,
                      bottom: 60,
                      onClick: () => onTriggerSkill('W'),
                      onHoldChange: hud.champion === 'irelia' ? down => onTouchKey('KeyW', down) : undefined,
                    },
                    {
                      hotkey: 'E',
                      label: eLabel,
                      resourceCost: eCost,
                      cd: hud.cdE,
                      maxCd: hud.maxCdE,
                      highlight: eHighlight,
                      disabled: Boolean(eLock) || (isYone && recallActive),
                      lockReason: eLock,
                      iconSrc: eIcon,
                      size: 48,
                      right: 62,
                      bottom: 102,
                      onClick: () => onTriggerSkill('E'),
                    },
                    {
                      hotkey: 'R',
                      label: rLabel,
                      resourceCost: rCost,
                      cd: hud.cdR,
                      maxCd: hud.maxCdR,
                      highlight: rHighlight,
                      disabled: Boolean(rLock),
                      lockReason: rLock,
                      iconSrc: rIcon,
                      size: 50,
                      right: 4,
                      bottom: 116,
                      onClick: () => onTriggerSkill('R'),
                    },
                    {
                      hotkey: '1',
                      label: 'Bình máu',
                      cd: potionUnlocked ? hud.hpPotionCooldown : 0,
                      maxCd: hud.maxPotionCooldown,
                      quantity: potionUnlocked ? hud.hpPotions : undefined,
                      disabled: !potionUnlocked,
                      titleText: hpTitle,
                      iconSrc: potionUnlocked ? PORO_POTION_ICON_SRC : undefined,
                      size: 44,
                      right: 164,
                      bottom: 26,
                      onClick: () => onTriggerSkill('HP'),
                    },
                    ...(canUseMp ? [{
                      hotkey:'2',label:'Bình hồi năng lượng',cd:hud.manaPotionCooldown??0,maxCd:hud.maxPotionCooldown,
                      quantity:hud.manaPotions??0,disabled:mpDisabled,iconSrc:MANA_POTION_ICON_SRC,
                      size:40,right:151,bottom:75,onClick:()=>onTriggerSkill('MP'),
                    }] : []),
                  ]}
                />
              </div>
            );
          }

          return (
            <div className="flex w-full items-end justify-center">
              <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 bg-[#090f1c]/90 border border-slate-700/85 p-1 sm:p-1.5 backdrop-blur-sm">
                <SkillSlot
                  hotkey="Q"
                  label={qLabel}
                  resourceCost={qCost}
                  disabled={Boolean(qLock)}
                  lockReason={qLock}
                  cd={hud.cdQ}
                  maxCd={hud.maxCdQ}
                  highlight={qHighlight}
                  stacks={qStacks}
                  maxStacks={maxQStacks}
                  onClick={() => onTriggerSkill('Q')}
                  iconSrc={qIcon}
                  twoLineLabel={hud.champion === 'zed'}
                />
                <SkillSlot
                  hotkey="W"
                  label={wLabel}
                  resourceCost={wCost}
                  disabled={Boolean(wLock)}
                  lockReason={wLock}
                  cd={hud.cdW}
                  maxCd={hud.maxCdW}
                  highlight={wHighlight}
                  onClick={() => onTriggerSkill('W')}
                  onHoldChange={hud.champion === 'irelia' ? down => onTouchKey('KeyW', down) : undefined}
                  titleText={hud.champion === 'irelia' ? 'Giữ W hoặc giữ biểu tượng, thả để chém (tối đa 2,75 giây)' : undefined}
                  iconSrc={wIcon}
                  twoLineLabel={hud.champion === 'zed'}
                />
                <SkillSlot
                  hotkey="E"
                  label={eLabel}
                  resourceCost={eCost}
                  cd={hud.cdE}
                  maxCd={hud.maxCdE}
                  highlight={eHighlight}
                  disabled={Boolean(eLock) || (isYone && recallActive)}
                  lockReason={eLock}
                  onClick={() => onTriggerSkill('E')}
                  iconSrc={eIcon}
                  twoLineLabel={hud.champion === 'zed'}
                />
                <SkillSlot
                  hotkey="R"
                  label={rLabel}
                  resourceCost={rCost}
                  cd={hud.cdR}
                  maxCd={hud.maxCdR}
                  highlight={rHighlight}
                  disabled={Boolean(rLock)}
                  lockReason={rLock}
                  onClick={() => onTriggerSkill('R')}
                  iconSrc={rIcon}
                  twoLineLabel={hud.champion === 'zed'}
                />
                <div className="h-8 w-px bg-slate-700 sm:mx-1 sm:h-10" />
                <SkillSlot
                  hotkey="1"
                  label=""
                  cd={potionUnlocked ? hud.hpPotionCooldown : 0}
                  maxCd={hud.maxPotionCooldown}
                  quantity={potionUnlocked ? hud.hpPotions : undefined}
                  disabled={!potionUnlocked}
                  titleText={hpTitle}
                  onClick={() => onTriggerSkill('HP')}
                  iconSrc={potionUnlocked ? PORO_POTION_ICON_SRC : undefined}
                />
                {canUseMp && <SkillSlot hotkey="2" label="" titleText="Bình hồi năng lượng"
                  cd={hud.manaPotionCooldown??0} maxCd={hud.maxPotionCooldown} quantity={hud.manaPotions??0}
                  disabled={mpDisabled} iconSrc={MANA_POTION_ICON_SRC} onClick={()=>onTriggerSkill('MP')} />}
              </div>
            </div>
          );
        })()}
      </div>
      {!showTouchControls && <GameVersionLabel location="game" className="fixed bottom-0.5 right-1 z-20 hidden [@media(hover:hover)_and_(pointer:fine)_and_(min-width:768px)]:block" />}
    </div>
  );
};

function VitalCaption({ label, value, boss = false, color }: {
  label: React.ReactNode;
  value: React.ReactNode;
  boss?: boolean;
  color?: string;
}) {
  return (
    <div className={`flex items-center justify-between font-mono-num ${boss
      ? 'gap-2 text-[11px] font-semibold text-rose-200'
      : 'gap-1 text-[10px] font-medium text-slate-200'}`} style={color ? { color } : undefined}>
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  );
}

function CombatResourceBar({ resource, champion, boss = false }: { resource: ResourceMeter; champion?:HudSnapshot['champion']; boss?: boolean }) {
  const { label, color } = resourceStyle(resource.kind,champion);
  const visibleCurrent=resource.current;
  return (
    <div className={`space-y-1 ${boss ? 'mt-1' : ''}`} data-combat-resource={resource.kind}>
      <VitalCaption boss={boss} label={label} value={`${visibleCurrent}/${resource.max}`} color={color} />
      <VitalMeter value={visibleCurrent} capacity={resource.max} label={label} color={color} />
    </div>
  );
}

function HealthBar({ hp, maxHp, shield, executeReady, infinite }: {
  hp: number;
  maxHp: number;
  shield: number;
  executeReady?: boolean;
  infinite?: boolean;
}) {
  return <VitalMeter value={hp} capacity={maxHp} shield={shield} executeReady={executeReady} infinite={infinite}
    label="Máu" suffix="HP" ariaValueText={infinite ? 'Máu vô hạn' : undefined} />;
}

function VitalMeter({ value, capacity, label, suffix = label, color, shield = 0, executeReady = false,
  infinite = false, ariaValueText }: {
  value: number;
  capacity: number;
  label: string;
  suffix?: string;
  color?: string;
  shield?: number;
  executeReady?: boolean;
  infinite?: boolean;
  ariaValueText?: string;
}) {
  // Keep a shield segment to the right of HP without overflowing the frame.
  const visualMax = Math.max(1, capacity, value + shield);
  const width = (amount: number) => `${Math.max(0, Math.min(100, (amount / visualMax) * 100))}%`;
  const current = Math.ceil(Math.max(0, value));
  const max = Math.ceil(capacity);
  const fillWidth = width(value);
  const shieldWidth = width(shield);
  const tween = 'transition-[width,left,opacity] duration-200 ease-out motion-reduce:transition-none';
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={infinite ? 1 : current}
      aria-valuemax={infinite ? 1 : max}
      aria-valuetext={ariaValueText ?? `${current}/${max} ${suffix}${shield > 0 ? `, ${Math.ceil(shield)} giáp ảo` : ''}`}
      className={`relative h-2.5 w-full overflow-hidden border bg-slate-950 ${
        executeReady ? 'border-rose-300 motion-safe:animate-pulse' : 'border-slate-700/80'
      }`}
    >
      <div aria-hidden="true" className={`absolute left-0 top-0 bottom-px ${executeReady ? 'bg-rose-300' : color ? '' : 'bg-red-500'} ${tween}`}
        style={{ width: fillWidth, backgroundColor: color }} />
      {shield > 0 && (
        <div aria-hidden="true" className={`absolute top-0 bottom-px bg-slate-100 ${tween}`}
          style={{ left: fillWidth, width: shieldWidth }} />
      )}
    </div>
  );
}

function CooldownClock({ cd, maxCd }: { cd: number; maxCd: number }) {
  if (cd <= 0 || maxCd <= 0) return null;
  const angle = Math.min(1, cd / maxCd) * 360;
  return <span aria-hidden="true" data-status-clock="" className="absolute inset-0"
    style={{ background: `conic-gradient(from 0deg, transparent 0deg ${360 - angle}deg, rgba(2,6,23,0.86) ${360 - angle}deg 360deg)` }} />;
}

function StatusTooltip({ label, detail, children }: { label: string; detail: string; children: React.ReactNode }) {
  return (
    <span className="pointer-events-auto group/status relative inline-flex shrink-0 cursor-default" tabIndex={0} role="img" aria-label={`${label}. ${detail}`}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-1 hidden w-52 border border-amber-500/50 bg-[#090f1c]/98 px-2.5 py-2 text-left text-[10px] leading-snug text-slate-200 shadow-lg group-hover/status:block group-focus/status:block"
      >
        <span className="mb-1 block font-semibold text-amber-300">{label}</span>
        <span className="block">{detail}</span>
      </span>
    </span>
  );
}

function getStatusSeconds(remaining: number): number {
  return Number.isFinite(remaining) && remaining > 0 ? Math.ceil(remaining) : 0;
}

function getStatusTenths(remaining: number): string {
  if (!Number.isFinite(remaining) || remaining <= 0) return '';
  return (Math.max(1, Math.ceil(remaining * 10 - 1e-7)) / 10).toFixed(1).replace('.', ',');
}

/** The shared status badge renders a number without a unit. */
function StatusCountdownBadge({ remaining, precision = 0 }: { remaining: number; precision?: 0 | 1 }) {
  const seconds = precision === 1 ? getStatusTenths(remaining) : getStatusSeconds(remaining);
  if (!seconds) return null;
  return (
    <span aria-hidden="true" data-status-countdown="" className="pointer-events-none absolute inset-0 grid place-items-center text-[10px] font-bold leading-none text-white drop-shadow-[0_1px_2px_#020617] font-mono-num">
      {seconds}
    </span>
  );
}

function TimedStatusIcon({ src, remaining, maxDuration, title, description, borderClass, precision = 0,statusId }: {
  src: string;
  remaining: number;
  maxDuration: number;
  title: string;
  description: string;
  borderClass: string;
  precision?: 0 | 1;
  statusId?: string;
}) {
  return (
    <StatusTooltip label={title} detail={`${description} Còn ${remaining.toFixed(1)} giây.`}>
      <span className={`relative block h-6 w-6 overflow-hidden border ${borderClass}`} data-boot-buff={statusId}>
        <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        <CooldownClock cd={remaining} maxCd={maxDuration} />
        <StatusCountdownBadge remaining={remaining} precision={precision} />
      </span>
    </StatusTooltip>
  );
}

function ScytheStatus({gold,remaining}:{gold:number;remaining:number}) {
  return <StatusTooltip label="Lưỡi hái" detail={`Nhận thêm ${gold} vàng khi hạ mục tiêu. Còn ${getStatusTenths(remaining)} giây.`}>
    <span data-scythe-status="" className="relative block h-6 w-6 overflow-hidden border border-amber-400/80">
      <img src={IONIA_GEAR.scythe.icon} alt="" className="h-full w-full object-cover" />
      <CooldownClock cd={remaining} maxCd={1.5} />
      <StatusCountdownBadge remaining={remaining} precision={1} />
      <span data-scythe-gold="" aria-hidden="true" className="absolute top-0 right-0 z-10 bg-slate-950/90 px-0.5 text-[8px] font-bold leading-none text-amber-200 font-mono-num">+{gold}</span>
    </span>
  </StatusTooltip>;
}

function DoranHelmetStatus({stacks=0,remaining=0}: {stacks?:number;remaining?:number}) {
  const count=Math.max(0,Math.min(30,Math.floor(stacks)));
  return <StatusTooltip label="Mũ Doran" detail={`Đã tích ${count}/30 stack · +${(count/2).toLocaleString('vi-VN')} Giáp và Kháng phép; giảm dần sau 6 giây không chịu đòn.`}>
    <span data-doran-helmet-status="" className="relative block h-6 w-6 overflow-hidden border border-amber-400/80">
      <img src={IONIA_GEAR.doranHelmet.icon} alt="" className="h-full w-full object-cover" />
      <CooldownClock cd={remaining} maxCd={HELMET_HOLD_SECONDS+HELMET_DECAY_SECONDS} />
      <StatusCountdownBadge remaining={remaining} precision={1} />
      <span data-doran-helmet-stack="" aria-hidden="true" className="absolute top-0 right-0 z-10 bg-slate-950/90 px-0.5 text-[8px] font-bold leading-none text-amber-200 font-mono-num">{count}</span>
    </span>
  </StatusTooltip>;
}

function DarkSealStatus({stacks}: {stacks?: number}) {
  const count=sanitizeDarkSealStacks(stacks);
  return <StatusTooltip label="Phong ấn hắc ám" detail={`Đã tích ${count}/${DARK_SEAL_MAX_STACKS} stack · +${(count/2).toLocaleString('vi-VN')} SMPT. Tử vong mất toàn bộ stack.`}>
    <span data-dark-seal-status="" className="relative block h-6 w-6 overflow-hidden border border-violet-400/80">
      <img src={IONIA_GEAR.darkSeal.icon} alt="" className="h-full w-full object-cover" />
      <span data-dark-seal-stack="" aria-hidden="true" className="absolute bottom-0 right-0 bg-slate-950/90 px-0.5 text-[10px] font-bold leading-none text-amber-200 font-mono-num">{count}</span>
    </span>
  </StatusTooltip>;
}

function PassiveStatus({ champion, cd, maxCd, shieldWindow = 0, shield = 0, ireliaStacks = 0, ireliaRemaining = 0 }: { champion: HudSnapshot['champion']; cd: number; maxCd: number; shieldWindow?: number; shield?:number; ireliaStacks?: number; ireliaRemaining?: number }) {
  const passive = CHAMPION_PASSIVES[champion];
  const inShieldWindow = champion === 'yasuo' && shieldWindow > 0;
  const isIrelia = champion === 'irelia';
  const remaining = champion === 'yasuo' ? (inShieldWindow ? shieldWindow : cd) : isIrelia ? ireliaRemaining : champion === 'shen' ? cd : 0;
  const detail = champion === 'yasuo'
    ? (inShieldWindow ? `Pha khiên còn ${remaining.toFixed(1)} giây.`
      : shield > 0 ? 'Đã có khiên nội tại. Thời lượng bắt đầu tính khi chịu đòn.'
        : 'Di chuyển để tích Nộ. Đủ 100 Nộ sẽ tự tạo khiên bằng 3% Máu tối đa.')
    : isPlayableIonianAlly(champion)
    ? ALLY_CHAMPION_SKILLS[champion].passiveDetail
    : 'Đòn đánh có tỉ lệ chí mạng tăng.';
  return (
    <StatusTooltip label={passive.label} detail={detail}>
      <span className="relative block h-6 w-6 overflow-hidden border border-slate-600">
        <img src={passive.icon} alt="" className="h-full w-full object-cover" />
        <CooldownClock cd={remaining} maxCd={isIrelia ? IRELIA_PASSIVE_SECONDS : inShieldWindow ? 1.25 : maxCd} />
        {isIrelia && ireliaStacks > 0 && <span className="absolute right-0 top-0 z-10 bg-slate-900 text-[8px] leading-none text-amber-200">{ireliaStacks}</span>}
        <StatusCountdownBadge remaining={remaining} precision={isIrelia ? 1 : 0} />
      </span>
    </StatusTooltip>
  );
}

interface SkillSlotProps {
  hotkey: string;
  label?: string;
  cd: number;
  maxCd: number;
  highlight?: boolean;
  disabled?: boolean;
  lockReason?: string;
  stacks?: number;
  maxStacks?: number;
  quantity?: number;
  resourceCost?: SkillResourceCostValue;
  iconFallback?: string;
  titleText?: string;
  onClick: () => void;
  onHoldChange?: (down: boolean) => void;
  iconSrc?: string;
  twoLineLabel?: boolean;
}

const SkillSlot: React.FC<SkillSlotProps> = ({
  hotkey,
  label,
  cd,
  maxCd,
  highlight,
  disabled,
  lockReason,
  stacks,
  maxStacks,
  quantity,
  resourceCost,
  iconFallback,
  titleText,
  onClick,
  onHoldChange,
  iconSrc,
  twoLineLabel,
}) => {
  const onCd = cd > 0;
  const activePointer = useRef<number | null>(null);
  const release = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointer.current !== event.pointerId) return;
    activePointer.current = null;
    onHoldChange?.(false);
  };

  return (
    <button
      type="button"
      onPointerDown={onHoldChange ? event => {
        if (disabled || event.button !== 0 || activePointer.current !== null) return;
        event.preventDefault();
        event.stopPropagation();
        activePointer.current = event.pointerId;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        onHoldChange(true);
      } : undefined}
      onPointerUp={onHoldChange ? release : undefined}
      onPointerCancel={onHoldChange ? release : undefined}
      onLostPointerCapture={onHoldChange ? release : undefined}
      onClick={event => {
        // Pointer gestures already cast through the held-key path; retain keyboard activation.
        if (!onHoldChange || event.detail === 0) onClick();
      }}
      onContextMenu={(e) => e.preventDefault()}
      disabled={disabled}
      title={lockReason ?? titleText ?? label}
      aria-label={lockReason ?? (label ? `${label} (${hotkey})` : titleText ?? hotkey)}
      className={`relative flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 touch-manipulation select-none flex-col items-center justify-end overflow-hidden border transition-all duration-100 cursor-pointer active:scale-95 disabled:cursor-default disabled:active:scale-100 ${
        highlight
          ? 'border-teal-300 shadow-[0_0_12px_rgba(94,234,212,0.45)]'
          : 'border-slate-700 hover:border-teal-500/70'
      }`}
    >
      {iconSrc ? (
        <img
          src={iconSrc}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover brightness-95 transition-transform duration-150"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center bg-slate-900 text-xs font-bold text-teal-200">{iconFallback}</span>
      )}
      <span className="absolute top-0 left-0 z-10 bg-[#070b14]/88 px-1 py-0.5 text-[10px] font-bold leading-none text-slate-100 font-mono-num">
        {hotkey}
      </span>
      {stacks !== undefined && stacks > 0 && (
        <span className="absolute top-0 right-0 z-10 bg-[#070b14]/88 px-1 py-0.5 text-[10px] font-bold leading-none text-teal-300 font-mono-num">
          {maxStacks === undefined ? stacks : `${stacks}/${maxStacks}`}
        </span>
      )}
      {quantity !== undefined && (
        <span className="absolute bottom-0 right-0 z-20 min-w-3 bg-[#070b14]/92 px-0.5 text-center text-[9px] font-bold leading-3 text-slate-100 font-mono-num">
          {quantity}
        </span>
      )}
      {label && (
        <span className="relative z-10 w-full truncate bg-[#070b14]/82 py-0.5 text-center text-[9px] font-medium leading-none text-slate-100 sm:text-[10px]">
          {label}
        </span>
      )}

      <SkillResourceCost cost={resourceCost} />
      <CooldownClock cd={cd} maxCd={maxCd} />
      {lockReason && (
        <span aria-hidden="true" className="absolute inset-0 z-30 grid place-items-center bg-slate-950/70 text-xl font-black text-rose-300">×</span>
      )}
      {onCd && !lockReason && (
        <span className="absolute inset-0 z-20 grid place-items-center pb-0.5 text-xs font-bold text-white drop-shadow font-mono-num">
          {cd >= 10 ? Math.ceil(cd) : Math.max(0.1, cd).toFixed(1)}
        </span>
      )}
    </button>
  );
};

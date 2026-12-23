import { starterQuestDialogue } from './systems/starterQuests';
import {recordQuestAcceptance} from './systems/questJournal';
import {skillCooldownScale,jumpSpeedScale} from './systems/bootEffects';
import { loseDarkSealStacks, type IoniaGear } from './systems/ioniaGear';
import {spendShopStock} from './systems/shopResale';
import { BORDER_REGION, BORDER_FINISHED, BORDER_BRIEFING, cleanBorderWaveKills } from './systems/borderSkirmish';
import { findSkillFooting, intersectsSolidTerrain } from './systems/skillTerrain';
import { advanceFallsClimb } from './systems/spiritFalls';
import { chargeYasuoFlow } from './systems/yasuoFlow';
import { canSelectTrialChampion, TRIAL_SECONDS, type TrialChampion } from './systems/championTrial';
import { getEngagedForestYone } from './systems/yoneForestEncounter';
import type { BagAction,BagItemId } from './systems/bagItems';
import { bridgeCinematicLocked, clampBridgeCombatant } from './systems/bridgeBossPhases';
import { SHEN_Q_SLOW_MOVE_SCALE } from './champions/shenKit';
import { CHAMPION_RESOURCE, newCombatResource, updateResource } from './systems/combatResource';
import { playerSkillChannel } from './systems/skillChannel';
import { recordDeathGold, resolveDeathGoldFooting, type DeathGoldFooting } from './systems/deathGold';
import { advanceIonianMoveAudio, createIonianMoveAudio, type IonianAudioChampion } from './ionianGameAudio';
import { advanceYasuoMoveAudio, createYasuoMoveAudio } from './yasuoGameAudio';
import { findMeleeJumpPlan, getLockedBasicTarget, getMeleeApproachVelocity, canAttackFromApproach, isBasicTargetable, isMeleeBasicInRange, type MeleeJumpPlan } from './systems/meleeTargeting';
import { advanceShenRunDistance, SHEN_LANDING_DURATION } from './systems/shenSprites';
import { advanceYoneMoveAudio, createYoneMoveAudioState } from './yoneGameAudio';
import { loadAutoAttackOnFocus, loadMeleeTargeting } from './settings';
import { cycleRangedBasicTarget, hasBasicTargeting, isTargetInView, selectRangedBasicTarget } from './systems/rangedBasicTarget';
import { bridgeCleared } from './systems/bridgeWave';
import { soundFX } from './audio';
import {
  canCastR,
  getLastBreathTargets,
  tryBasicAttackYasuo,
  tryCastE,
  tryCastQ,
  tryCastR,
  tryCastW,
  updateUltSequence,
} from './champions/yasuo';
import {
  clearYoneCombat,
  tryBasicAttackYone,
  tryCastYoneSkill,
  updateYoneCombat,
} from './champions/yoneCombat';
import {
  cancelIreliaW,
  createInitialAllyChampionState,
  isPlayableIonianAlly,
  resetAllyChampionState,
  tryBasicAttackAllyChampion,
  tryCastAllyChampionSkill,
  updateAllyChampionCombat,
} from './champions/ioniaAlliesCombat';
import { renderGameWorld, RenderWorldState } from './renderer';
import { castZedSkill, createZedState, tryBasicAttackZed, updateZed } from './champions/zedCombat';
import { createInitialSave, loadSaveData, writeSaveData } from './save';
import { yasuoSprites } from './sprites';
import { computeChampionStats, resetPlayerCombatState, spawnBurst, spawnFloatingText, tickChampionShield, tickDoranRing } from './systems/combat';
import { createInitialPlayerState, GameEngineCallbacks, GameEngineContext } from './systems/context';
import {
  clearDevEnemies,
  clearDevLogs,
  resetDevPlayerState,
  selectDevUnit,
  setDevConfig,
  setDevPanelOpen,
  setDevAnimation,
  spawnDevPracticeLine,
  spawnDevSelectedEnemy,
  startDevDuel,
  startDevMode,
  switchDevChampion,
  triggerDevUnitAirborne,
  triggerDevUnitAttack,
} from './systems/devSandbox';
import { spawnEnemyFromTemplate, updateEnemies, updateRespawns } from './systems/enemies';
import { buildHudSnapshot } from './systems/hudSnapshot';
import {
  canUseSecondJump,
  DOUBLE_JUMP_SPEED,
  JUMP_SPEED,
  updateCamera,
  updatePlayerPhysics,
} from './systems/physics';
import {
  updateDrops,
  updateEffects,
  updateProjectiles,
  updateTornadoes,
  updateWindWalls,
} from './systems/projectiles';
import {
  actOnBagItem,
  sellShopItem,
  buyPotion,
  tickManaPotion,
  useManaPotion,
  canOpenAreliaShop,
  canOpenShenShop,
  canOpenHayunShop,
  buyTrialCard,
  canOpenIreliaShop,
  buyIoniaGear,
  finishAreliaIntro,
  getPortalLockReason,
  respawnInVillage,
  travelToRegion,
  tryInteract,
  upgradeHpPotion,
  upgradeManaPotion,
  useHpPotion,
} from './systems/quests';
import { ATAKHAN_LEGACY_KIND, getAtakhanTracePosition, isAtakhanOutroPlaying, updateAtakhanOutro } from './systems/atakhanStory';
import { startBridgeCollapse, updateBridgeEncounter } from './systems/bridgeEncounter';
import { createWindBridge, updateWindBridgeLoads, windBridgeBodyOffset, windBridgeEffectOffset, type BridgeLoad, type WindBridge } from './systems/windBridge';
import {
  CombatSkill,
  NpcId,
  DevUnitKind,
  GameScreenState,
  PlayerSaveData,
  RegionId,
} from './types';
import { REGIONS, getChampionMoveSpeed } from './worldData';

export type EngineCallbacks = GameEngineCallbacks;

export class YasuoGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameEngineContext;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudSyncTimer = 0;
  private readonly yasuoMoveAudio = createYasuoMoveAudio();
  private readonly yoneMoveAudio = createYoneMoveAudioState();
  private ionianMoveAudio = createIonianMoveAudio();
  private ionianMoveChampion?: IonianAudioChampion;
  private readonly offscreenRespawns = new Map<RegionId, GameEngineContext['respawnTimers']>();

  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private inputPaused = false;
  private trialChampion?: TrialChampion;
  private windBridge?: WindBridge;
  private lastDeathGoldFooting?: DeathGoldFooting;
  private ambientMotes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }> = [];

  private meleeAttackOrder: { uid: number; repeat?: boolean; jump?: MeleeJumpPlan } | undefined;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D context');
    }
    this.ctx = context;

    const initialSave = loadSaveData() || createInitialSave();
    this.state = {
      time: 0,
      gameState: 'TITLE_MENU',
      save: initialSave,
      dev: {
        isDevMode: false,
        selectedUnit: 'wasteland_stalker',
        champion: 'yasuo',
        timeScale: 1,
        godMode: true,
        noCooldown: true,
        enemyAiActive: false,
        panelOpen: true,
        animationOverride: 'auto',
        damageLogs: [],
        lastDamageDealt: 0,
        totalDamageDealt: 0,
        lastDamageTaken: 0,
        totalDamageTaken: 0,
        logUid: 1,
      },
      yone: {
        action: null,
        spirit: null,
        shield: 0,
        shieldTimer: 0,
        nextSlashRight: false,
        q3Recovery: 0,
      },
      allyChampion: createInitialAllyChampionState(),
      zed: createZedState(),
      player: createInitialPlayerState(),
      duelKnockup: 0,
      duelStunnedUntilLanding: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      meleeTargetingEnabled: loadMeleeTargeting(),
      autoAttackOnFocus: loadAutoAttackOnFocus(),
      cameraX: 0,
      cameraY: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
      hitstopTimer: 0,
      bannerMessage: null,
      bannerTimer: 0,
      hudVitalDirty: false,
      victoryShownOnce: initialSave.bossesDefeated.includes('boss_azir'),
      nextEnemyUid: 1,
      enemies: [],
      respawnTimers: [],
      projectiles: [],
      tornadoes: [],
      windWalls: [],
      slashArcs: [],
      drops: [],
      particles: [],
      floatingTexts: [],
      tutorialFlags: {
        moved: false,
        qTornado: false,
        windWall: false,
        dash: false,
        ult: false,
      },
      callbacks,
      getChampion: () => (this.state.dev.isDevMode ? this.state.dev.champion : this.trialChampion ?? 'yasuo'),
      getViewportSize: () => ({
        viewW: this.canvas.clientWidth || window.innerWidth,
        viewH: this.canvas.clientHeight || window.innerHeight,
      }),
      effectOffsetAt:(x,y)=>{
        const bridge=this.windBridge;
        if(!bridge||this.state.bridgeAssist?.collapse)return 0;
        const bodies=[this.state.player,...this.state.enemies,...Object.values(this.state.bridgeAssist?.allies??{}).map(a=>({x:a.x-a.w/2,y:a.y,w:a.w,h:a.h,onGround:Math.abs(a.y+a.h-bridge.deck.y)<2}))];
        const body=bodies.find(b=>Math.abs(b.x+b.w/2-x)<2&&y>=b.y-50&&y<=b.y+b.h+5);
        return body?windBridgeBodyOffset(bridge,body):windBridgeEffectOffset(bridge,x,y);
      },
      persistSave: () => {
        if (!this.state.dev.isDevMode) {
          writeSaveData(this.state.save);
        }
      },
      emitHud: () => {
        this.emitHud();
      },
      showBanner: (msg: string) => {
        this.state.bannerMessage = msg;
        this.state.bannerTimer = 3.0;
      },
      setGameState: (nextState: GameScreenState) => {
        this.setGameState(nextState);
      },
      recalcPlayerStats: (restoreFull = false) => {
        this.recalcPlayerStats(restoreFull);
      },
      loadRegion: (regionId: RegionId, spawnOverride?: { x: number; y: number }) => {
        this.loadRegion(regionId, spawnOverride);
      },
    };

    yasuoSprites.ensureLoaded();
    this.recalcPlayerStats(true);
    this.initAmbientMotes();
    this.loadRegion(this.state.save.currentRegion);

    this.bindEvents();
    this.resizeCanvas();
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    for (let i = 0; i < 42; i++) {
      this.ambientMotes.push({
        x: Math.random() * 1600,
        y: Math.random() * 800,
        size: 2.2 + Math.random() * 3.2,
        speedX: -24 - Math.random() * 36,
        speedY: 10 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.resizeCanvas);
    this.canvas.addEventListener?.('pointerdown', this.handleAttackPointer);
    this.canvas.addEventListener?.('pointermove', this.handleZedPointerMove);
  }

  public destroy(): void {
    soundFX.setYasuoWindWallActive(false);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.resizeCanvas);
    this.canvas.removeEventListener?.('pointerdown', this.handleAttackPointer);
    this.canvas.removeEventListener?.('pointermove', this.handleZedPointerMove);
  }

  private resizeCanvas = (): void => {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private handleWindowBlur = (): void => {
    cancelIreliaW(this.state);
    this.cancelMeleeOrder();
    this.heldKeys.clear();
    this.justPressedKeys.clear();
  };

  private handleZedPointerMove = (e: PointerEvent): void => {
    if (this.state.getChampion() !== 'zed') return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { viewW, viewH } = this.state.getViewportSize();
    this.state.zed.cursorX = (e.clientX - rect.left) * viewW / rect.width + this.state.cameraX;
    this.state.zed.cursorY = (e.clientY - rect.top) * viewH / rect.height + this.state.cameraY;
  };

  public canOpenAreliaShop(): boolean {
    return !this.inputPaused && this.state.player.hp > 0 && canOpenAreliaShop(this.state);
  }

  public finishAreliaIntro(): boolean {
    return finishAreliaIntro(this.state);
  }

  public canOpenIreliaShop() { return !this.inputPaused && this.state.player.hp > 0 && canOpenIreliaShop(this.state); }

  public canOpenHayunShop(): boolean { return !this.inputPaused && this.state.player.hp > 0 && canOpenHayunShop(this.state); }

  public buyTrialCard() { return buyTrialCard(this.state); }

  public startChampionTrial(champion: TrialChampion): { ok: boolean; message: string } {
    const s = this.state;
    if (s.dev.isDevMode || s.gameState !== 'PLAYING' || s.player.hp<=0 ||
        bridgeCinematicLocked(s.bridgeAssist) || this.trialChampion ||
        (s.save.trialCards??0)<=0 || !canSelectTrialChampion(s.save, champion)) {
      return {ok:false,message:'Không thể dùng thẻ cho tướng này lúc này.'};
    }
    spendShopStock(s.save,'trial');
    s.save.trialCards = (s.save.trialCards??0)-1;
    s.trialRemaining = TRIAL_SECONDS;
    this.switchTrialForm(champion);
    s.persistSave();
    s.showBanner('Thẻ Thử Tướng · 90 giây');
    s.emitHud();
    return {ok:true,message:'Đã biến hình trong 90 giây.'};
  }

  private switchTrialForm(champion?: TrialChampion): void {
    const s=this.state, p=s.player;
    // A change of form must not heal the player, clear crowd control, or reset active cooldowns.
    const hpRatio = p.hp / p.maxHp;
    const motion = {vx:p.vx, cdQ:p.cdQ, cdW:p.cdW, cdE:p.cdE, cdR:p.cdR,
      basicAttackCooldown:p.basicAttackCooldown, hpPotionCooldown:p.hpPotionCooldown,
      hpPotionRegenTimer:p.hpPotionRegenTimer,hpPotionRegenMaxDuration:p.hpPotionRegenMaxDuration,
      hpPotionRegenTickTimer:p.hpPotionRegenTickTimer,invulnTimer:p.invulnTimer,dropThroughTimer:p.dropThroughTimer};
    const cc = {duelKnockup:s.duelKnockup,duelStunTimer:s.duelStunTimer,duelStunnedUntilLanding:s.duelStunnedUntilLanding};
    const guard = s.bridgeAssist && {guardHp:s.bridgeAssist.guardHp,guardUntil:s.bridgeAssist.guardUntil};
    resetPlayerCombatState(s,{keepVy:true,keepDefeatTimer:true});
    if (guard && s.bridgeAssist) Object.assign(s.bridgeAssist,guard);
    Object.assign(s,cc);
    Object.assign(p,motion);
    this.trialChampion=champion;
    this.recalcPlayerStats(false);
    p.hp=hpRatio>0?Math.max(1,Math.round(hpRatio*p.maxHp)):0;
    if (!champion) s.trialRemaining=undefined;
    s.rangedBasicTargetUid=undefined;
    this.cancelMeleeOrder();
  }

  public canOpenShenShop() { return !this.inputPaused && this.state.player.hp > 0 && canOpenShenShop(this.state); }

  public buyIoniaGear(key: IoniaGear) { return buyIoniaGear(this.state, key); }

  public getNpcDialogue(npcId: NpcId, requireNearby = false) {
    const npc = REGIONS[this.state.save.currentRegion].npcs.find((npc) => npc.id === npcId);
    const p = this.state.player;
    if (!npc || (requireNearby && Math.hypot(npc.x - p.x - p.w/2, npc.y - p.y - p.h) > 112)) return null;
    return {
      name: npc.name,
      line: npcId==='border_irelia'
        ? this.state.save.borderSkirmishCleared ? BORDER_FINISHED
          : this.state.save.borderQuestAccepted && (this.state.save.borderWaveKills?.length??0)>0
            ? `Còn ${7-cleanBorderWaveKills(this.state.save.borderWaveKills).length} tên Noxus ở các chốt. Hãy giữ vững tuyến phòng thủ!`
            : BORDER_BRIEFING
        : (!this.state.dev.isDevMode ? starterQuestDialogue(this.state.save,npcId) : undefined) ?? npc.dialog,
      x: npc.x - this.state.cameraX,
      y: npc.y - this.state.cameraY - 114,
    };
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      cancelIreliaW(this.state);
      soundFX.setYasuoWindWallActive(false);
      this.cancelMeleeOrder();
      this.heldKeys.clear();
      this.justPressedKeys.clear();
    }
  }

  private faceBasicTarget(target: Pick<GameEngineContext['enemies'][number], 'x' | 'w'>): void {
    const p = this.state.player;
    const dx = target.x + target.w / 2 - (p.x + p.w / 2);
    if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  }

  private cancelMeleeOrder(): void {
    if (this.meleeAttackOrder && this.state.player.dashingTimer <= 0) this.state.player.vx = 0;
    this.meleeAttackOrder = undefined;
  }

  private isManualCombatInput(code: string): boolean {
    return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'MobileDrop', 'KeyQ', 'KeyW', 'IreliaPointerW', 'KeyE', 'KeyR'].includes(code);
  }

  private handleAttackPointer = (e: PointerEvent): void => {
    const s = this.state;
    const touch=e.pointerType==='touch'||e.pointerType==='pen';
    if (e.button !== 0 || !e.isPrimary || this.inputPaused || s.gameState !== 'PLAYING' ||
        (!touch && (!s.meleeTargetingEnabled || s.getChampion() === 'karma')) || (s.dev.isDevMode && s.dev.panelOpen) ||
        bridgeCinematicLocked(s.bridgeAssist)) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { viewW, viewH } = s.getViewportSize();
    const x = (e.clientX - rect.left) * viewW / rect.width + s.cameraX;
    const y = (e.clientY - rect.top) * viewH / rect.height + s.cameraY;
    const candidates = s.enemies.filter(enemy => isBasicTargetable(s, enemy) &&
      x >= enemy.x - 8 && x <= enemy.x + enemy.w + 8 && y >= enemy.y - 12 && y <= enemy.y + enemy.h + 8);
    const target = selectRangedBasicTarget(s.getChampion(), s.player, candidates, undefined, Infinity);
    if (!target) return;
    e.preventDefault();
    this.cancelMeleeOrder();
    s.rangedBasicTargetUid = target.uid;
    this.meleeAttackOrder = { uid: target.uid, repeat:s.autoAttackOnFocus };
    this.faceBasicTarget(target);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'Tab') return;
    // The title UI owns its shortcuts and native keyboard button activation.
    if (this.state.gameState === 'TITLE_MENU') return;
    // Leave native keyboard activation/scrolling to the pause settings UI.
    if (this.state.gameState === 'PAUSED') {
      if (code === 'Escape' && !this.inputPaused && !e.repeat) {
        this.setGameState('PLAYING');
        soundFX.playUiClick();
      }
      return;
    }
    // Live shops and Dev inputs accept keyboard editing without steering the
    // player or opening map/bag underneath the focused number field.
    if (code !== 'Escape' &&
        (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="textbox"]')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (this.state.gameState === 'PLAYING' && code === 'KeyM') {
      this.state.callbacks.onToggleMap();
      return;
    }
    if (this.state.gameState === 'PLAYING' && code === 'KeyB') {
      this.state.callbacks.onToggleBag();
      return;
    }

    if (this.inputPaused) {
      return;
    }

    // Shop is an independent interaction, like F. The Dev panel itself must
    // not disable P when the keyboard is focused on gameplay.
    if (this.state.gameState === 'PLAYING' && (code === 'KeyP' || e.key?.toLowerCase() === 'p') &&
        !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) {
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="textbox"]')) return;
      e.preventDefault();
      if (!e.repeat) this.state.callbacks.onOpenNearbyShop?.();
      return;
    }

    if (code === 'Escape') {
      if (e.repeat) return;
      if (this.state.gameState === 'PLAYING') {
        this.setGameState('PAUSED');
        soundFX.playUiClick();
      }
      return;
    }

    if (this.state.gameState !== 'PLAYING') return;
    if (this.isManualCombatInput(code)) this.cancelMeleeOrder();

    if ((code === 'Backquote' || e.key === String.fromCharCode(96)) &&
        !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && hasBasicTargeting(this.state.getChampion())) {
      e.preventDefault();
      if (!e.repeat) this.cycleBasicTarget();
      return;
    }

    if (!this.heldKeys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.heldKeys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  public startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.max(0, Math.min(rawDt, 0.05));

      this.update(dt);
      if (this.state.hudVitalDirty) this.emitHud();
      // The title is opaque and does not display the world canvas.
      if (this.state.gameState !== 'TITLE_MENU') this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setGameState(state: GameScreenState): void {
    if(state==='GAME_OVER'){this.state.doranHelmet=undefined;this.state.scytheProc=undefined;this.state.bootProc=undefined;if(loseDarkSealStacks(this.state.save))this.state.persistSave();}
    if (state !== 'PLAYING') { cancelIreliaW(this.state); soundFX.setYasuoWindWallActive(false); }
    this.cancelMeleeOrder();
    if (state === 'TITLE_MENU' && this.trialChampion) this.switchTrialForm();
    if (state === 'TITLE_MENU' && this.state.dev.isDevMode) {
      this.state.dev.isDevMode = false;
      this.state.dev.godMode = this.state.dev.noCooldown = this.state.dev.enemyAiActive = false;
      this.state.dev.panelOpen = false;
      this.state.dev.timeScale = 1;
      this.state.dev.animationOverride = 'auto';
      this.state.save = loadSaveData() || createInitialSave();
      clearYoneCombat(this.state);
      this.state.player.passiveCd = 0;
      this.recalcPlayerStats(true);
      this.loadRegion(this.state.save.currentRegion);
    }
    this.state.gameState = state;
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.state.callbacks.onGameStateChange(state);
    this.emitHud();
  }

  public startOrContinueGame(): void {
    soundFX.playUiClick();
    if (this.state.dev.isDevMode) {
      switchDevChampion(this.state, 'yasuo');
      this.state.dev.isDevMode = false;
      this.state.dev.godMode = this.state.dev.noCooldown = this.state.dev.enemyAiActive = false;
      this.state.dev.panelOpen = false;
      this.state.dev.timeScale = 1;
      this.state.dev.animationOverride = 'auto';
      this.state.save = loadSaveData() || createInitialSave();
      this.recalcPlayerStats(true);
      this.loadRegion(this.state.save.currentRegion);
    }
    if (this.state.player.hp <= 0) {
      // Continuing after defeat uses the same safe checkpoint as Respawn.
      this.respawnInVillage();
      return;
    }
    this.setGameState('PLAYING');
    if (this.state.save.currentRegion === 'wasteland_prologue' && this.state.save.questIndex === 0) {
      this.state.showBanner('Màn 1 · Leo khỏi vực để tìm đường tới Cầu Gió Ionia');
    } else {
      this.state.showBanner(REGIONS[this.state.save.currentRegion].name);
    }
  }

  public startNewGame(): void {
    if (this.trialChampion) this.switchTrialForm();
    soundFX.playUiClick();
    switchDevChampion(this.state, 'yasuo');
    this.state.dev.isDevMode = false;
    this.state.dev.godMode = this.state.dev.noCooldown = this.state.dev.enemyAiActive = false;
    this.state.dev.panelOpen = false;
    this.state.dev.timeScale = 1;
    this.state.dev.animationOverride = 'auto';
    this.offscreenRespawns.clear();
    this.state.respawnTimers = [];
    this.state.save = createInitialSave();
    clearYoneCombat(this.state);
    this.state.player.passiveCd = 0;
    this.state.victoryShownOnce = false;
    this.state.tutorialFlags = { moved: false, qTornado: false, windWall: false, dash: false, ult: false };
    this.state.persistSave();
    this.recalcPlayerStats(true);
    this.loadRegion('wasteland_prologue');
    this.setGameState('PLAYING');
    this.state.showBanner('Màn 1 · Leo khỏi vực để tìm đường tới Cầu Gió Ionia');
  }

  public startDevMode(): void {
    this.stashCurrentRespawns();
    startDevMode(this.state);
  }
  public selectDevUnit(unit: DevUnitKind): void { selectDevUnit(this.state, unit); }
  public spawnDevSelectedEnemy(): void { spawnDevSelectedEnemy(this.state); }
  public spawnDevPracticeLine(count: 10 | 15): void {
    if (!this.state.dev.isDevMode) return;
    spawnDevPracticeLine(this.state, count);
    this.cancelMeleeOrder();
    updateCamera(this.state, 1);
  }
  public clearDevEnemies(): void { clearDevEnemies(this.state); }
  public triggerDevUnitAttack(): void { triggerDevUnitAttack(this.state); }
  public triggerDevUnitAirborne(): void { triggerDevUnitAirborne(this.state); }
  public setDevAnimation(anim: string): void { setDevAnimation(this.state, anim); }
  public setDevConfig(opts: Parameters<typeof setDevConfig>[1]): void { setDevConfig(this.state, opts); }
  public setDevPanelOpen(open: boolean): void { setDevPanelOpen(this.state, open); }
  public resetDevPlayerState(): void { resetDevPlayerState(this.state); }
  public clearDevLogs(): void { clearDevLogs(this.state); }
  private resetRavineAttempt(): void {
    const { save } = this.state;
    if (this.state.dev.isDevMode || save.currentRegion !== 'wasteland_prologue') return;
    if (!save.unlockedRegions.includes('ionia_bridge') && save.questIndex <= 1) {
      // The exit is not reached yet: require the tutorial kills again, without paying its reward twice.
      if (save.questIndex === 1) save.ravineQuestRewardClaimed = true;
      save.questIndex = 0;
      save.questKills = 0;
      this.state.tutorialFlags = { moved: false, qTornado: false, windWall: false, dash: false, ult: false };
      this.state.persistSave();
    }
    this.state.respawnTimers = [];
    this.offscreenRespawns.delete('wasteland_prologue');
  }

  public respawnInVillage(): void {
    if (this.trialChampion) this.switchTrialForm();
    const retryRavine = !this.state.dev.isDevMode && this.state.save.currentRegion === 'wasteland_prologue';
    if (getEngagedForestYone(this.state)) {
      this.state.respawnTimers = [];
      this.offscreenRespawns.delete('ionia_forest');
    }
    this.resetRavineAttempt();
    respawnInVillage(this.state, (kind) => startDevDuel(this.state, kind));
    if (retryRavine) {
      const p = this.state.player;
      p.onGround = true;
      p.jumpsLeft = 2;
      p.facing = 1;
      updateCamera(this.state, 1);
    }
    if (this.state.getChampion() === 'yone') {
      soundFX.playYoneGameSfx('respawn');
      soundFX.playYoneGameVoice('respawnVoice', true);
    } else if (this.state.getChampion() === 'yasuo') {
      soundFX.playYasuoSfx('respawn');
    }
  }

  public getSaveSnapshot(): PlayerSaveData {
    return { ...this.state.save };
  }

  private recalcPlayerStats(restoreFull = false): void {
    const stats = computeChampionStats(this.state.save.level, this.state.getChampion(),this.state.save.ioniaGear,this.state.save.darkSealStacks);
    const p = this.state.player;
    const resource = newCombatResource(CHAMPION_RESOURCE[this.state.getChampion()], this.state.save.level);
    if (!restoreFull && resource && p.resource?.kind === resource.kind) resource.current = Math.min(resource.max, p.resource.current);
    p.resource = resource;
    p.maxHp = stats.maxHp;
    p.maxCdQ = stats.maxCdQ;
    if (restoreFull) {
      this.state.doranHelmet=undefined;
      this.state.scytheProc=undefined;
      this.state.bootProc=undefined;
      p.hp = p.maxHp;
      p.passiveCd = 0;
      p.defeatTimer = 0;
      p.wAnimTimer = 0;
      p.basicAttackCooldown = 0;
      p.attackAnimTimer = 0;
    } else {
      p.hp = Math.min(p.hp, p.maxHp);
    }
  }

  private stashCurrentRespawns(): void {
    if (!this.state.dev.isDevMode && this.state.respawnTimers.length > 0) {
      this.offscreenRespawns.set(this.state.save.currentRegion, this.state.respawnTimers);
    }
  }

  private tickOffscreenRespawns(dt: number): void {
    if (this.state.dev.isDevMode) return;
    for (const [regionId, timers] of this.offscreenRespawns) {
      for (const timer of timers) timer.timer -= dt;
      const pending = timers.filter((timer) => timer.timer > 0);
      if (pending.length > 0) this.offscreenRespawns.set(regionId, pending);
      else this.offscreenRespawns.delete(regionId);
    }
  }

  public loadRegion(regionId: RegionId, spawnOverride?: { x: number; y: number }): void {
    this.cancelMeleeOrder();
    const region = REGIONS[regionId];
    this.stashCurrentRespawns();
    this.state.bridgeAssist = undefined;
    this.state.fallsClimb=undefined;
    this.state.templeBellStep = regionId==='ionia_wind_temple' && this.state.save.templeBellsSolved ? 3 : 0;
    this.state.templeBellRings = {};
    if (!this.state.save.templeBellsSolved && this.state.save.questIndex===3) this.state.save.questKills=0;
    this.state.rangedBasicTargetUid = undefined;
    const deck = regionId === 'ionia_bridge' ? region.platforms.find((p) => p.style === 'bridge') : undefined;
    this.windBridge = deck ? createWindBridge(deck, 52) : undefined;
    this.state.save.currentRegion = regionId;
    if(!this.state.dev.isDevMode)recordQuestAcceptance(this.state.save);
    if (!this.state.save.unlockedRegions.includes(regionId)) {
      this.state.save.unlockedRegions.push(regionId);
    }
    this.state.persistSave();
    const yasuoDefense = this.state.getChampion() === 'yasuo'
      ? { shield: this.state.yone.shield, shieldTimer: this.state.yone.shieldTimer }
      : undefined;
    clearYoneCombat(this.state);
    resetAllyChampionState(this.state.allyChampion);
    if (yasuoDefense) Object.assign(this.state.yone, yasuoDefense);
    this.state.duelKnockup = 0;
    this.state.duelRoot = 0;
    this.state.shenQSlowUntil = undefined;
    this.state.shenTaunt = undefined;
    this.state.duelStunTimer = 0;
    this.state.duelStunnedUntilLanding = false;

    const p = this.state.player;
    p.x = spawnOverride ? spawnOverride.x : region.spawnX;
    p.y = (spawnOverride ? spawnOverride.y : region.spawnY) - p.h;
    this.lastDeathGoldFooting = resolveDeathGoldFooting(regionId, p.x + p.w / 2, p.y + p.h);
    p.vx = 0;
    p.vy = 0;
    p.dashingTimer = 0;
    p.wAnimTimer = 0;
    p.attackAnimTimer = 0;
    p.basicAttackCooldown = 0;
    p.ultTimer = 0;
    p.scarfPoints = Array.from({ length: 6 }, () => ({
      x: p.x + p.w / 2,
      y: p.y + 18,
    }));

    this.state.enemies = [];
    this.state.respawnTimers = this.state.dev.isDevMode ? [] : (this.offscreenRespawns.get(regionId) ?? []);
    if (!this.state.dev.isDevMode) this.offscreenRespawns.delete(regionId);
    this.state.projectiles = [];
    this.state.karmaBlasts = [];
    this.state.tornadoes = [];
    this.state.windWalls = [];
    soundFX.setYasuoWindWallActive(false);
    this.state.slashArcs = [];
    this.state.drops = [];
    this.state.particles = [];
    this.state.floatingTexts = [];

    const waitingSpawns = new Set(this.state.respawnTimers.map((timer) => timer.spawnIndex));
    region.spawns.forEach((sp, index) => {
      if (waitingSpawns.has(index)) return;
      if (!this.state.dev.isDevMode && regionId===BORDER_REGION && cleanBorderWaveKills(this.state.save.borderWaveKills).includes(index)) return;
      if (!this.state.dev.isDevMode && regionId === 'ionia_bridge' && !bridgeCleared(this.state.save)
          && this.state.save.bridgeWaveKills?.includes(index)) return;
      if (!this.state.dev.isDevMode && (sp.kind === 'boss_yone' || sp.kind === ATAKHAN_LEGACY_KIND) && this.state.save.bossesDefeated.includes(sp.kind)) return;
      spawnEnemyFromTemplate(this.state, index, sp.kind, sp.x, sp.y, sp.patrolMinX, sp.patrolMaxX);
    });

    this.emitHud();
  }

  public setMeleeTargetingEnabled(enabled: boolean): void {
    this.state.meleeTargetingEnabled = enabled;
    if (!enabled && this.state.getChampion() !== 'karma') {
      this.cancelMeleeOrder();
      this.state.rangedBasicTargetUid = undefined;
    }
  }

  public setAutoAttackOnFocus(enabled: boolean): void {
    this.state.autoAttackOnFocus = enabled;
    if (!enabled) this.cancelMeleeOrder();
  }

  public triggerSkillFromUi(skill: CombatSkill | 'HP' | 'MP' | 'INTERACT', holdIreliaW = false): void {
    if (skill !== 'HP' && skill !== 'MP' && skill !== 'INTERACT') { this.cancelMeleeOrder(); this.state.dev.animationOverride='auto'; }
    if (this.state.gameState !== 'PLAYING' || this.state.fallsClimb || bridgeCinematicLocked(this.state.bridgeAssist)) return;
    if (skill !== 'HP' && skill !== 'MP' && (this.state.allyChampion.shenR || (this.state.shenTaunt?.until ?? 0) > this.state.time)) return;
    if ((this.state.duelKnockup > 0 || this.state.duelStunnedUntilLanding || (this.state.duelStunTimer ?? 0) > 0) &&
      (skill === 'Q' || skill === 'W' || skill === 'E' || skill === 'R')) {
      return;
    }
    const champ = this.state.getChampion();
    if (champ === 'irelia' && this.state.allyChampion.ireliaWHold !== undefined && skill !== 'HP') return;
    const keepsFacing = ((champ === 'irelia' || champ === 'shen') && skill === 'E') || (champ === 'yasuo' && skill === 'R');
    if (!keepsFacing && champ !== 'karma' && skill !== 'HP' && skill !== 'MP' && skill !== 'INTERACT') {
      const target = getLockedBasicTarget(this.state);
      const p = this.state.player;
      const gap = target ? target.x + target.w / 2 - p.x - p.w / 2 : 0;
      if (gap) p.facing = gap > 0 ? 1 : -1;
    }
    if (champ === 'yone' && (skill === 'Q' || skill === 'W' || skill === 'E' || skill === 'R')) {
      tryCastYoneSkill(this.state, skill);
      return;
    }
    if (champ === 'zed' && (skill === 'Q' || skill === 'W' || skill === 'E' || skill === 'R')) { castZedSkill(this.state, skill); return; }
    if (isPlayableIonianAlly(champ) && (skill === 'Q' || skill === 'W' || skill === 'E' || skill === 'R')) {
      tryCastAllyChampionSkill(this.state, skill, holdIreliaW);
      return;
    }
    if (skill === 'Q') tryCastQ(this.state);
    else if (skill === 'W') tryCastW(this.state);
    else if (skill === 'E') tryCastE(this.state);
    else if (skill === 'R') tryCastR(this.state);
    else if (skill === 'HP') useHpPotion(this.state);
    else if (skill === 'MP') useManaPotion(this.state);
    else if (skill === 'INTERACT') tryInteract(this.state);
  }

  private isIreliaWHeld(): boolean {
    return this.heldKeys.has('KeyW') || this.heldKeys.has('IreliaPointerW');
  }

  // A mobile tap can end between two simulation frames (including hitstop).
  // Start the target order immediately instead of relying on a held keyboard key.
  private startMobileBasicAttack(): void {
    const s=this.state;
    if(this.inputPaused||s.gameState!=='PLAYING'||s.player.hp<=0||s.fallsClimb||
      (s.dev.isDevMode&&s.dev.panelOpen)||bridgeCinematicLocked(s.bridgeAssist))return;
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','MobileDrop'].some(key=>this.heldKeys.has(key)))return;
    const {viewW,viewH}=s.getViewportSize();
    const view={x:s.cameraX,y:s.cameraY,width:viewW,height:viewH};
    const target=getLockedBasicTarget(s)??selectRangedBasicTarget(s.getChampion(),s.player,
      s.enemies.filter(e=>isBasicTargetable(s,e)&&isTargetInView(e,view)),undefined,Infinity);
    if(!target)return;
    if(this.meleeAttackOrder?.uid!==target.uid)this.cancelMeleeOrder();
    s.rangedBasicTargetUid=target.uid;
    this.meleeAttackOrder={uid:target.uid,repeat:s.autoAttackOnFocus};
    this.faceBasicTarget(target);
  }

  public setTouchKey(code: string, down: boolean): void {
    if (code === 'KeyW' && (this.state.getChampion() === 'irelia' || this.heldKeys.has('IreliaPointerW'))) {
      code = 'IreliaPointerW';
    }
    if (down) {
      if (this.isManualCombatInput(code)) this.cancelMeleeOrder();
      if (!this.heldKeys.has(code)) {
        this.justPressedKeys.add(code);
        if(code==='MobileAttack')this.startMobileBasicAttack();
      }
      this.heldKeys.add(code);
    } else {
      this.heldKeys.delete(code);
    }
  }

  public cycleBasicTarget(): number | undefined {
    const s=this.state;
    if (this.inputPaused || s.gameState!=='PLAYING' || s.fallsClimb ||
        !hasBasicTargeting(s.getChampion()) || (s.dev.isDevMode && s.dev.panelOpen) ||
        bridgeCinematicLocked(s.bridgeAssist)) return;
    const previous=s.rangedBasicTargetUid, view=s.getViewportSize();
    s.rangedBasicTargetUid=cycleRangedBasicTarget(s.getChampion(),s.player,
      s.enemies.filter(e=>isBasicTargetable(s,e)),previous,
      {x:s.cameraX,y:s.cameraY,width:view.viewW,height:view.viewH});
    const focused=s.enemies.find(e=>e.uid===s.rangedBasicTargetUid);
    if (s.rangedBasicTargetUid!==previous || !focused) this.cancelMeleeOrder();
    if (focused) {
      if (s.autoAttackOnFocus && !this.meleeAttackOrder?.repeat) this.meleeAttackOrder={uid:focused.uid,repeat:true};
      this.faceBasicTarget(focused);
    }
    return s.rangedBasicTargetUid;
  }

  public sellShopItem(item:BagItemId,quantity:number){return sellShopItem(this.state,item,quantity);}

  public actOnBag(item:BagItemId,action:BagAction) {return actOnBagItem(this.state,item,action);}

  public buyPotion(type: 'hp'|'mp'): { ok: boolean; message: string } {
    return buyPotion(this.state, type);
  }

  public upgradeManaPotion() { return upgradeManaPotion(this.state); }

  public upgradeHpPotion(): { ok: boolean; message: string } {
    return upgradeHpPotion(this.state);
  }

  public travelToRegion(regionId: RegionId): boolean {
    return travelToRegion(this.state, regionId);
  }

  private update(rawDt: number): void {
    if (!Number.isFinite(rawDt) || rawDt <= 0) return;
    if (this.inputPaused) {
      soundFX.setYasuoWindWallActive(false);
      this.justPressedKeys.clear();
      return;
    }

    const dt = this.state.dev.isDevMode && this.state.gameState === 'PLAYING'
      ? rawDt * this.state.dev.timeScale
      : rawDt;
    this.state.time += dt;

    for (const mote of this.ambientMotes) {
      mote.x += mote.speedX * dt;
      mote.y += mote.speedY * dt;
    }

    if (this.state.gameState !== 'PLAYING') {
      this.justPressedKeys.clear();
      return;
    }

    if (this.state.bannerTimer > 0) {
      this.state.bannerTimer -= dt;
      if (this.state.bannerTimer <= 0) this.state.bannerMessage = null;
    }

    if (this.state.hitstopTimer > 0) {
      this.state.hitstopTimer -= dt;
      updateCamera(this.state, dt);
      this.justPressedKeys.clear();
      return;
    }

    const p = this.state.player;
    if (p.hp <= 0) {
      if (p.defeatTimer === 0) {
        recordDeathGold(this.state, this.lastDeathGoldFooting);
        if (this.state.getChampion() === 'yone') {
          soundFX.playYoneGameSfx('death');
          soundFX.playYoneGameVoice('deathVoice', true);
        } else if (this.state.getChampion() === 'yasuo') {
          soundFX.playYasuoSfx('death');
          soundFX.playYasuoVoice('deathVoice', true);
        }
        resetPlayerCombatState(this.state, { keepVy: true, keepDefeatTimer: true });
      }
      p.defeatTimer += dt;
      p.vx = 0;
      updatePlayerPhysics(this.state, dt);
      updateEffects(this.state, dt);
      updateCamera(this.state, dt);
      this.justPressedKeys.clear();
      if (p.defeatTimer >= 0.85) {
        this.resetRavineAttempt();
        this.setGameState('GAME_OVER');
      }
      return;
    }

    if (p.onGround) {
      this.lastDeathGoldFooting = resolveDeathGoldFooting(this.state.save.currentRegion, p.x + p.w / 2, p.y + p.h)
        ?? this.lastDeathGoldFooting;
    }
    if (this.trialChampion && !bridgeCinematicLocked(this.state.bridgeAssist)) {
      this.state.trialRemaining = Math.max(0,(this.state.trialRemaining??0)-dt);
      if (this.state.trialRemaining <= 1e-6) {
        this.switchTrialForm();
        this.state.showBanner('Thẻ Thử Tướng đã hết hiệu lực.');
        this.state.emitHud();
      }
    }
    this.updateCooldowns(dt);
    // Mana does not refill just by waiting in Ionia Village.
    if (this.state.save.currentRegion !== 'ionia_village' || p.resource?.kind !== 'mana') {
      updateResource(p.resource, dt);
    }
    tickManaPotion(this.state,dt);
    tickDoranRing(this.state,dt);
    if (!this.state.fallsClimb) this.handleInputs(dt);
    else this.cancelMeleeOrder();
    if (bridgeCinematicLocked(this.state.bridgeAssist)) this.cancelMeleeOrder();
    if (this.state.getChampion() === 'yone') updateYoneCombat(this.state, dt);
    else if (isPlayableIonianAlly(this.state.getChampion())) updateAllyChampionCombat(this.state, dt, this.isIreliaWHeld());
    if (this.state.getChampion() === 'zed') updateZed(this.state, dt);
    const wasGrounded = p.onGround;
    const beforeWalkX = p.x;
    const flowSpeed = p.dashingTimer>0 ? Math.abs(p.dashVx) : getChampionMoveSpeed('yasuo',this.state.save.ioniaGear);
    const approachSpeed = this.windBridge && !wasGrounded ? Math.max(0, p.vy) : 0;
    if ((this.state.shenQSlowUntil ?? 0) > this.state.time && p.dashingTimer <= 0) p.vx *= SHEN_Q_SLOW_MOVE_SCALE;
    const climbed=advanceFallsClimb(this.state,dt);
    if (!climbed && !this.state.bridgeAssist?.phaseScene && !this.state.bridgeAssist?.collapse) updatePlayerPhysics(this.state, dt);
    if (this.state.getChampion() === 'yone') {
      const cue = advanceYoneMoveAudio(this.yoneMoveAudio, dt,
        p.onGround && Math.abs(p.x - beforeWalkX) > 8 * dt, !!this.state.yone.action || !!this.state.yone.spirit);
      if (cue === 'idle') soundFX.playYoneGameSfx(cue);
      else if (cue) soundFX.playYoneGameVoice(cue);
    } else if (this.state.getChampion() === 'yasuo') {
      const cue = advanceYasuoMoveAudio(this.yasuoMoveAudio, dt, p.onGround && Math.abs(p.x - beforeWalkX) > 8 * dt,
        p.attackAnimTimer > 0 || p.wAnimTimer > 0 || p.dashingTimer > 0 || p.ultTimer > 0 || this.inputPaused);
      if (cue === 'idle') soundFX.playYasuoSfx(cue);
      if (cue === 'move') soundFX.playYasuoVoice(cue);
    }
    const movementChampion = this.state.getChampion();
    if (isPlayableIonianAlly(movementChampion)) {
      if (movementChampion !== this.ionianMoveChampion) this.ionianMoveAudio = createIonianMoveAudio();
      this.ionianMoveChampion = movementChampion;
      if (advanceIonianMoveAudio(this.ionianMoveAudio, dt,
        wasGrounded && p.onGround && Math.abs(p.x - beforeWalkX) > 8 * dt,
        this.inputPaused || this.state.dev.panelOpen || this.state.allyChampion.actionTimer > 0 ||
          p.attackAnimTimer > 0 || p.dashingTimer > 0)) soundFX.playIonianCue(movementChampion, 'move');
    } else this.ionianMoveChampion = undefined;
    if (this.state.getChampion() === 'shen') {
      const anim = this.state.allyChampion;
      if (!wasGrounded && p.onGround) anim.shenLandingTimer = SHEN_LANDING_DURATION;
      else if (!p.onGround) anim.shenLandingTimer = 0;
      if (wasGrounded && p.onGround && p.dashingTimer <= 0 && Math.abs(p.vx) > 15) {
        anim.shenRunDistance = advanceShenRunDistance(anim.shenRunDistance, p.x - beforeWalkX);
      } else {
        anim.shenRunDistance = 0;
      }
    }
    const region = REGIONS[this.state.save.currentRegion];
    clampBridgeCombatant(this.state.bridgeAssist,p);
    if (!climbed && movementChampion === 'yasuo' && !bridgeCinematicLocked(this.state.bridgeAssist) &&
        this.state.duelKnockup <= 0 && !this.state.duelStunnedUntilLanding &&
        (this.state.duelStunTimer??0)<=0 && (this.state.duelRoot??0)<=0 && p.ultTimer<=0 &&
        !(this.state.dev.isDevMode && this.state.dev.panelOpen)) {
      const shield = chargeYasuoFlow(p.resource,p.x-beforeWalkX,dt,flowSpeed,
        p.maxHp,this.state.yone.shield,this.state.yone.shieldTimer);
      if (shield > 0) {
        this.state.yone.shield = shield;
        this.state.hudVitalDirty = true;
        if (!soundFX.playYasuoSfx('shieldOn')) soundFX.playBlockProjectile();
        spawnFloatingText(this.state,p.x+p.w/2,p.y-16,`KHIÊN +${shield}`,'#67e8f9',.95);
      }
    }
    const invalidPosition = !Number.isFinite(p.x) || !Number.isFinite(p.y);
    const trappedInTerrain = !region.resetOnFall && !climbed && !bridgeCinematicLocked(this.state.bridgeAssist) &&
      p.ultTimer<=0 && this.state.yone.action?.kind!=='r' && this.state.yone.action?.kind!=='eBack' &&
      intersectsSolidTerrain(region,p);
    if (!this.state.bridgeAssist?.collapse && (invalidPosition || trappedInTerrain || p.y > region.height + 12)) {
      if (!invalidPosition && !this.state.dev.isDevMode && region.id === 'wasteland_prologue') {
        recordDeathGold(this.state, this.lastDeathGoldFooting);
        p.hp = 0;
        resetPlayerCombatState(this.state);
        this.resetRavineAttempt();
        this.setGameState('GAME_OVER');
        return;
      }
      if (!invalidPosition && region.id === 'ionia_bridge' && startBridgeCollapse(this.state)) return;
      // Keep normal ravine/bridge retries; other maps recover to last confirmed floor.
      // Never reset a save, HP, gold, quest, cooldowns or previously defeated enemies.
      const last = this.lastDeathGoldFooting?.regionId===region.id ? this.lastDeathGoldFooting : undefined;
      const retry = region.resetOnFall && !invalidPosition;
      const desiredX = retry ? region.spawnX : (last ? last.x-p.w/2 : region.spawnX);
      const desiredFoot = retry ? region.spawnY : (last?.y ?? region.spawnY);
      const site = findSkillFooting(this.state,{...p,x:desiredX},desiredX,desiredFoot);
      p.x = site?.x ?? region.spawnX;
      p.y = site?.y ?? region.spawnY-p.h;
      p.vx = p.vy = p.dashVx = p.dashingTimer = p.dropThroughTimer = 0;
      p.ultTimer = p.ultSlashStep = 0;
      p.ultTargets = [];
      p.onGround = true;
      p.jumpsLeft = 2;
      p.afterimages = [];
      this.state.yone.action = null;
      if (this.state.yone.spirit) {
        this.state.yone.spirit = null;
        p.cdE = Math.max(p.cdE,p.maxCdE);
      }
      this.state.allyChampion.shenR = undefined;
      cancelIreliaW(this.state);
      this.state.allyChampion.ireliaQVisual = undefined;
      this.state.allyChampion.ireliaDashTimer = 0;
      this.state.allyChampion.actionKind = 'none';
      this.state.allyChampion.actionTimer = 0;
      this.state.fallsClimb = undefined;
      this.state.duelKnockup = this.state.duelRoot = this.state.duelStunTimer = 0;
      this.state.duelStunnedUntilLanding = false;
      this.state.jumpBufferTimer = 0;
      this.cancelMeleeOrder();
      for (const point of p.scarfPoints) {point.x=p.x+p.w/2;point.y=p.y+18;}
      this.state.showBanner(retry ? 'Thử lại từ đầu đoạn đường.' : 'Đã đưa nhân vật về vị trí an toàn.');
    }
    updateUltSequence(this.state, dt);
    updateBridgeEncounter(this.state, dt);
    if (this.state.gameState !== 'PLAYING') return;
    const enemyFallSpeeds = this.windBridge
      ? new Map(
          this.state.enemies
            .filter((e) => !e.dead && !e.onGround)
            .map((e) => [e.uid, Math.max(0, e.vy)])
        )
      : undefined;
    const flowTrack = this.state.enemies.filter(e=>e.bot?.champion==='yasuo' && !e.dead &&
      e.airborneTimer<=0 && e.suspendedTimer<=0 && !e.stunnedUntilLanding && (e.stunTimer??0)<=0)
      .map(e=>({e,x:e.x,dash:['e','eq1','eq2','eq3'].includes(e.bot?.action?.move??'')}));
    updateEnemies(this.state, dt);
    for(const {e,x,dash} of flowTrack) {
      const bot=e.bot!;
      const shield=chargeYasuoFlow(e.resource,e.x-x,dt,dash?1000:getChampionMoveSpeed('yasuo'),e.maxHp,bot.shield,bot.shieldTimer);
      if(shield>0) {
        bot.shield=shield;
        this.state.hudVitalDirty=true;
        spawnFloatingText(this.state,e.x+e.w/2,e.y-16,`KHIÊN +${shield}`,'#67e8f9',.78);
      }
    }
    if (this.state.bridgeAssist) clampBridgeCombatant(this.state.bridgeAssist,this.state.bridgeAssist.enemy);
    if (this.windBridge) {
      const loads: BridgeLoad[] = [
        { body: p, landingSpeed: p.onGround ? approachSpeed : 0, weightScale: 1 },
      ];
      for (const e of this.state.enemies) {
        if (e.dead) continue;
        const introLanding = this.state.bridgeAssist?.introImpactThisTick && this.state.bridgeAssist.enemy === e;
        const fallSpeed = introLanding ? 920 : enemyFallSpeeds?.get(e.uid) ?? 0;
        loads.push({
          body: e,
          landingSpeed: e.onGround ? fallSpeed : 0,
          weightScale: e.isBoss ? 1.85 : 0.9,
        });
      }
      const allies = this.state.bridgeAssist?.allies;
      if (allies) {
        for (const id of ['irelia', 'shen', 'karma'] as const) {
          const ally = allies[id];
          if (ally.defeated || ally.hp <= 0) continue;
          loads.push({
            body: { x: ally.x - ally.w / 2, y: ally.y, w: ally.w, h: ally.h, onGround: Math.abs(ally.y+ally.h-this.windBridge.deck.y)<2 },
            landingSpeed: 0,
            weightScale: 0.85,
          });
        }
      }
      updateWindBridgeLoads(this.windBridge, loads, dt);
    }
    updateAtakhanOutro(this.state);
    updateRespawns(this.state, dt);
    this.tickOffscreenRespawns(dt);
    updateTornadoes(this.state, dt);
    updateWindWalls(this.state, dt);
    const view = this.state.getViewportSize();
    const cx = this.state.cameraX, cy = this.state.cameraY;
    soundFX.setYasuoWindWallActive(this.state.windWalls.some(wall =>
      wall.life > 0 && wall.x + wall.w >= cx && wall.x <= cx + view.viewW &&
      wall.y + wall.h >= cy && wall.y <= cy + view.viewH
    ));
    updateProjectiles(this.state, dt);
    updateDrops(this.state, dt);
    updateEffects(this.state, dt);
    updateCamera(this.state, dt);
    if (this.state.rangedBasicTargetUid !== undefined && !getLockedBasicTarget(this.state)) {
      this.state.rangedBasicTargetUid = undefined;
    }

    this.justPressedKeys.clear();

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateCooldowns(dt: number): void {
    const p = this.state.player;
    this.state.duelKnockup = Math.max(0, this.state.duelKnockup - dt);
    this.state.duelRoot = Math.max(0, (this.state.duelRoot ?? 0) - dt);
    this.state.duelStunTimer = Math.max(0, (this.state.duelStunTimer ?? 0) - dt);
    const skillDt=dt/skillCooldownScale(this.state.save.ioniaGear);
    p.cdQ = Math.max(0, p.cdQ - skillDt);
    p.cdW = Math.max(0, p.cdW - skillDt);
    p.cdE = Math.max(0, p.cdE - skillDt);
    p.cdR = Math.max(0, p.cdR - skillDt);
    p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.wAnimTimer = Math.max(0, p.wAnimTimer - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.armorPenTimer = Math.max(0, p.armorPenTimer - dt);
    p.hpPotionCooldown = Math.max(0, p.hpPotionCooldown - dt);
    if (p.hpPotionRegenTimer > 0) {
      const regenDt = Math.min(dt, p.hpPotionRegenTimer);
      p.hpPotionRegenTimer = Math.max(0, p.hpPotionRegenTimer - regenDt);
      p.hpPotionRegenTickTimer += regenDt;
      while (p.hpPotionRegenTickTimer >= 1 - 1e-6) {
        p.hpPotionRegenTickTimer -= 1;
        const heal = p.maxHp * (this.state.save.hpPotionHealPercent / 100 / 6);
        p.hp = Math.min(p.maxHp, p.hp + heal);
        spawnFloatingText(this.state, p.x + p.w / 2, p.y - 12, `+${Math.round(heal)} HP`, '#4ade80', 0.78);
      }
      if (p.hpPotionRegenTimer === 0) {
        p.hpPotionRegenMaxDuration = 0;
        p.hpPotionRegenTickTimer = 0;
      }
    }
    p.basicAttackCooldown = Math.max(0, p.basicAttackCooldown - dt);
    const previousShield = this.state.yone.shield;
    const previousShieldTimer = this.state.yone.shieldTimer;
    const defense = tickChampionShield(previousShield, previousShieldTimer, p.passiveCd, dt,
      0,this.state.getChampion()==='yasuo'&&p.resource?.kind==='rage'&&p.resource.current>=p.resource.max?p.maxHp:undefined);
    this.state.yone.shield = defense.shield;
    this.state.yone.shieldTimer = defense.shieldTimer;
    if (this.state.getChampion() === 'yone' && previousShieldTimer > 0 && defense.shieldTimer <= 0) soundFX.playYoneGameSfx('wShieldEnd');
    if (this.state.getChampion() === 'yasuo' && previousShieldTimer > 0 && defense.shieldTimer <= 0 && defense.shield===0) soundFX.playYasuoSfx('shieldOff');
    p.passiveCd = defense.passiveCd;
    if (previousShield !== defense.shield) this.state.hudVitalDirty = true;
    p.q3ReadyFadeTimer = Math.max(0, p.q3ReadyFadeTimer - dt);

    for (const enemy of this.state.enemies) {
      enemy.markedByETimer = Math.max(0, enemy.markedByETimer - dt);
      if (enemy.ireliaMarkTimer) enemy.ireliaMarkTimer = Math.max(0, enemy.ireliaMarkTimer - dt);
    }

    if (p.qStacks > 0) {
      p.qStackTimer -= dt;
      if (p.qStackTimer <= 0) {
        if (p.qStacks >= 2) p.q3ReadyFadeTimer = 0.24;
        p.qStacks = 0;
      }
    }

    const region = REGIONS[this.state.save.currentRegion];
    if (region.id !== 'ionia_village' && region.isSafeZone && !this.state.enemies.some((enemy) => enemy.bot && !enemy.dead)) {
      p.hp = Math.min(p.maxHp, p.hp + 18 * dt);
    }

    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
  }

  private handleInputs(dt: number): void {
    const p = this.state.player;
    if (this.state.getChampion() === 'irelia' && this.state.allyChampion.ireliaWHold !== undefined) return;
    if (bridgeCinematicLocked(this.state.bridgeAssist) || p.ultTimer > 0 || this.state.yone.action?.kind === 'eBack' || this.state.duelKnockup > 0 || this.state.duelStunnedUntilLanding || (this.state.duelStunTimer ?? 0) > 0) {
      return;
    }

    if (this.state.allyChampion.shenR) { p.vx = 0; return; }
    const taunt = this.state.shenTaunt;
    if (taunt && taunt.until > this.state.time) {
      const source = this.state.enemies.find(e => e.uid === taunt.uid && !e.dead && e.hp > 0);
      if (source) {
        this.cancelMeleeOrder();
        const gap = source.x + source.w / 2 - p.x - p.w / 2;
        if (gap) p.facing = gap > 0 ? 1 : -1;
        this.state.rangedBasicTargetUid = source.uid;
        if (Math.abs(gap) <= 77) { p.vx = 0; this.fireBasicAttack(); }
        else p.vx = p.facing * getChampionMoveSpeed(this.state.getChampion(),this.state.save.ioniaGear);
        return;
      }
    }
    if (taunt) this.state.shenTaunt = undefined;
    const rooted = (this.state.duelRoot ?? 0) > 0;
    if (rooted) this.cancelMeleeOrder();
    const left = !rooted && this.heldKeys.has('ArrowLeft');
    const right = !rooted && this.heldKeys.has('ArrowRight');
    const down = !rooted && this.heldKeys.has('ArrowDown');

    const jumpPressed =
      !rooted && (this.justPressedKeys.has('Space') ||
      this.justPressedKeys.has('ArrowUp'));

    if (!rooted && this.justPressedKeys.has('MobileDrop') && p.onGround) {
      p.dropThroughTimer = 0.24;
      p.onGround = false;
      p.y += 4;
    }

    if (jumpPressed) {
      if (down && p.onGround) {
        p.dropThroughTimer = 0.24;
        p.onGround = false;
        p.y += 4;
      } else {
        this.state.jumpBufferTimer = 0.11;
      }
    } else {
      this.state.jumpBufferTimer = Math.max(0, this.state.jumpBufferTimer - dt);
    }

    if (p.dashingTimer <= 0) {
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      if (moveDir !== 0) {
        this.state.tutorialFlags.moved = true;
        p.facing = moveDir as 1 | -1;
        const speedBoost = this.state.allyChampion.moveBoostTimer > 0 ? 1.28 : 1;
        p.vx = moveDir * getChampionMoveSpeed(this.state.getChampion(),this.state.save.ioniaGear) * speedBoost;
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      }

      if (this.state.jumpBufferTimer > 0) {
        if (p.onGround || this.state.coyoteTimer > 0) {
          p.vy = -JUMP_SPEED*jumpSpeedScale(this.state.save.ioniaGear);
          p.onGround = false;
          p.jumpsLeft = 1;
          this.state.coyoteTimer = 0;
          this.state.jumpBufferTimer = 0;
          p.scaleX = 0.84;
          p.scaleY = 1.18;
          soundFX.playJump();
          spawnBurst(this.state, p.x + p.w / 2, p.y + p.h, '#99f6e4', 6, 90);
        } else if (canUseSecondJump(p.jumpsLeft, p.vy)) {
          p.vy = -DOUBLE_JUMP_SPEED*jumpSpeedScale(this.state.save.ioniaGear);
          p.jumpsLeft -= 1;
          this.state.jumpBufferTimer = 0;
          p.scaleX = 0.85;
          p.scaleY = 1.16;
          soundFX.playJump();
          spawnBurst(this.state, p.x + p.w / 2, p.y + p.h, '#67e8f9', 9, 130);
        }
      }
    }

    if (this.justPressedKeys.has('KeyQ')) this.triggerSkillFromUi('Q');
    if (this.justPressedKeys.has('KeyW') || (this.state.getChampion() === 'irelia' && this.justPressedKeys.has('IreliaPointerW')))
      this.triggerSkillFromUi('W', true);
    if (this.justPressedKeys.has('KeyE')) this.triggerSkillFromUi('E');
    if (this.justPressedKeys.has('KeyR')) this.triggerSkillFromUi('R');
    const manualMove = left || right || down || jumpPressed || this.justPressedKeys.has('MobileDrop');
    const skillPressed = ['KeyQ', 'KeyW', 'IreliaPointerW', 'KeyE', 'KeyR'].some(code => this.justPressedKeys.has(code));
    this.handleBasicAttackInput(dt, manualMove || rooted, skillPressed);
    if (this.justPressedKeys.has('Digit1')) useHpPotion(this.state);
    if (this.justPressedKeys.has('Digit2')) useManaPotion(this.state);
    if (this.justPressedKeys.has('KeyF') || this.justPressedKeys.has('Enter')) tryInteract(this.state);
  }

  private fireBasicAttack(): boolean {
    this.state.dev.animationOverride='auto';
    const champ = this.state.getChampion();
    const cooldown = this.state.player.basicAttackCooldown;
    if (champ === 'yone') tryBasicAttackYone(this.state);
    else if (champ === 'zed') tryBasicAttackZed(this.state);
    else if (isPlayableIonianAlly(champ)) tryBasicAttackAllyChampion(this.state);
    else tryBasicAttackYasuo(this.state);
    return this.state.player.basicAttackCooldown > cooldown;
  }

  private handleBasicAttackInput(dt: number, manualMove: boolean, skillPressed: boolean): void {
    const s = this.state, p = s.player, champ = s.getChampion();
    const pressed = this.justPressedKeys.has('KeyA') || this.justPressedKeys.has('MobileAttack');
    const held = this.heldKeys.has('KeyA') || this.heldKeys.has('MobileAttack');
    if (skillPressed) { this.cancelMeleeOrder(); return; }
    if (manualMove) this.meleeAttackOrder = undefined;
    const target = getLockedBasicTarget(s);
    if (target && pressed) this.faceBasicTarget(target);
    if ((champ !== 'karma' || s.autoAttackOnFocus) && target && pressed && !manualMove && this.meleeAttackOrder?.uid !== target.uid) {
      this.meleeAttackOrder = { uid: target.uid, repeat:s.autoAttackOnFocus };
    }

    const order = this.meleeAttackOrder;
    if (order) {
      const moveSpeed = getChampionMoveSpeed(champ,s.save.ioniaGear);
      if (p.dashingTimer > 0 || p.attackAnimTimer > 0 || p.wAnimTimer > 0 || s.yone.action) return;
      if (order.jump?.launched && !p.onGround) {
        const gap = order.jump.landingX - (p.x + p.w / 2);
        p.vx = Math.max(-moveSpeed, Math.min(moveSpeed, gap / Math.max(dt, 1e-6)));
        return;
      }
      if (!target || target.uid !== order.uid) { this.cancelMeleeOrder(); return; }
      if (!p.onGround) return;
      if (order.jump?.launched) order.jump = undefined;
      if (canAttackFromApproach(s, p, target)) {
        p.vx = 0;
        this.faceBasicTarget(target);
        if (this.fireBasicAttack() && !order.repeat) this.meleeAttackOrder = undefined;
        return;
      }

      const walk = getMeleeApproachVelocity(s, target, dt);
      if (walk !== undefined) {
        order.jump = undefined;
        p.vx = walk;
        if (walk && !pressed) p.facing = walk > 0 ? 1 : -1;
        return;
      }
      if (order.jump && Math.abs(order.jump.launchY - (p.y + p.h)) > 1) order.jump = undefined;
      const plan = order.jump ??= findMeleeJumpPlan(s, target, dt);
      if (!plan) { this.cancelMeleeOrder(); return; }
      const gap = plan.launchX - (p.x + p.w / 2);
      if (Math.abs(gap) > 0.75) {
        p.vx = Math.max(-moveSpeed, Math.min(moveSpeed, gap / Math.max(dt, 1e-6)));
        if (!pressed) p.facing = gap > 0 ? 1 : -1;
        return;
      }
      plan.launched = true;
      const travel = plan.landingX - (p.x + p.w / 2);
      p.vx = Math.max(-moveSpeed, Math.min(moveSpeed, travel / Math.max(dt, 1e-6)));
      if (travel !== 0 && !pressed) p.facing = travel > 0 ? 1 : -1;
      p.vy = plan.dropThrough ? 0 : -JUMP_SPEED*jumpSpeedScale(s.save.ioniaGear);
      if (plan.dropThrough) {
        p.dropThroughTimer = 0.24;
        p.y += 4;
      }
      p.onGround = false;
      p.jumpsLeft = plan.dropThrough ? 2 : 1;
      s.coyoteTimer = 0;
      s.jumpBufferTimer = 0;
      if (!plan.dropThrough) soundFX.playJump();
      return;
    }

    if ((held || pressed) && (champ === 'karma' || !target || isMeleeBasicInRange(champ, p, target))) {
      this.fireBasicAttack();
    }
  }

  private emitHud(): void {
    this.state.hudVitalDirty = false;
    this.state.callbacks.onHudUpdate(buildHudSnapshot(this.state));
  }

  private render(): void {
    const { viewW, viewH } = this.state.getViewportSize();
    const region = REGIONS[this.state.save.currentRegion];
    const p = this.state.player;

    const shakeMag = this.state.shakeTimer > 0 ? this.state.shakeIntensity * (this.state.shakeTimer / 0.35) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const worldState: RenderWorldState = {
      time: this.state.time,
      region,
      cameraX: this.state.cameraX,
      cameraY: this.state.cameraY,
      shakeX,
      shakeY,
      windBridge: this.windBridge,
      bridgeAssist: this.state.bridgeAssist,
      templeBellStep: this.state.templeBellStep,
      templeBellRings: this.state.templeBellRings,
      atakhanTrace: isAtakhanOutroPlaying(this.state) ? null : getAtakhanTracePosition(region, this.state.save, this.state.dev.isDevMode),
      player: {
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        vx: p.vx,
        vy: p.vy,
        facing: p.facing,
        onGround: p.onGround,
        hp: p.hp,
        hpPotionRegenTimer: p.hpPotionRegenTimer,
        defeatTimer: p.defeatTimer,
        scaleX: p.scaleX,
        scaleY: p.scaleY,
        hitFlashTimer: p.hitFlashTimer,
        invulnTimer: p.invulnTimer,
        dashingTimer: p.dashingTimer,
        wAnimTimer: p.wAnimTimer,
        ultTimer: p.ultTimer,
        attackAnimTimer: p.attackAnimTimer,
        attackAnimKind: p.attackAnimKind,
        basicAttackVariant: p.basicAttackVariant,
        qStacks: p.qStacks,
        qStackTimer: p.qStackTimer,
        q3ReadyFadeTimer: p.q3ReadyFadeTimer,
        scarfPoints: p.scarfPoints,
        afterimages: p.afterimages,
        devAnimationOverride: this.state.dev.isDevMode ? this.state.dev.animationOverride : 'auto',
      },
      playerSkillChannel: playerSkillChannel(this.state),
      enemies: this.state.enemies,
      rangedBasicTargetUid: this.state.rangedBasicTargetUid,
      meleeTargetingEnabled: this.state.meleeTargetingEnabled,
      champion: this.state.getChampion(),
      allyChampion: this.state.allyChampion,
      zed: this.state.zed,
      shield: this.state.yone.shield,
      yone: this.state.getChampion() === 'yone'
        ? { action: this.state.yone.action, spirit: this.state.yone.spirit, shield: this.state.yone.shield, wShieldRemaining: this.state.yone.shieldTimer }
        : undefined,
      rTargets: this.state.getChampion() === 'yasuo' && canCastR(this.state) ? getLastBreathTargets(this.state) : [],
      projectiles: this.state.projectiles,
      karmaBlasts: this.state.karmaBlasts,
      tornadoes: this.state.tornadoes,
      windWalls: this.state.windWalls,
      slashArcs: this.state.slashArcs,
      drops: this.state.drops,
      bagDrops:this.state.save.bagDrops,
      deathGold: this.state.dev.isDevMode ? undefined : this.state.save.deathGoldPouch,
      particles: this.state.particles,
      floatingTexts: this.state.floatingTexts,
      portalLockReason: (portal) => getPortalLockReason(this.state, portal),
      ambientMotes: this.ambientMotes,
    };

    renderGameWorld(this.ctx, viewW, viewH, worldState);
  }
}

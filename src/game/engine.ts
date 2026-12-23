import { advanceIonianMoveAudio, createIonianMoveAudio, type IonianAudioChampion } from './ionianGameAudio';
import { advanceYasuoMoveAudio, createYasuoMoveAudio } from './yasuoGameAudio';
import { findMeleeJumpPlan, getLockedBasicTarget, getMeleeApproachVelocity, isBasicTargetable, isMeleeBasicInRange, type MeleeJumpPlan } from './systems/meleeTargeting';
import { advanceShenRunDistance, SHEN_LANDING_DURATION } from './systems/shenSprites';
import { advanceYoneMoveAudio, createYoneMoveAudioState } from './yoneGameAudio';
import { loadMeleeTargeting } from './settings';
import { cycleRangedBasicTarget, hasBasicTargeting, selectRangedBasicTarget } from './systems/rangedBasicTarget';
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
import { YasuoAnimName, yasuoSprites } from './sprites';
import { computeChampionStats, resetPlayerCombatState, spawnBurst, spawnFloatingText, tickChampionShield } from './systems/combat';
import { createInitialPlayerState, GameEngineCallbacks, GameEngineContext } from './systems/context';
import {
  clearDevEnemies,
  clearDevLogs,
  resetDevPlayerState,
  selectDevUnit,
  setDevConfig,
  setDevPanelOpen,
  setDevYasuoAnim,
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
  MOVE_SPEED,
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
  buyPotion,
  canOpenAreliaShop,
  canOpenShenShop,
  canOpenIreliaShop,
  buyIoniaGear,
  finishAreliaIntro,
  getPortalLockReason,
  respawnInVillage,
  travelToRegion,
  tryInteract,
  upgradeHpPotion,
  useHpPotion,
} from './systems/quests';
import { ATAKHAN_LEGACY_KIND, getAtakhanTracePosition, isAtakhanOutroPlaying, updateAtakhanOutro } from './systems/atakhanStory';
import { updateBridgeEncounter } from './systems/bridgeEncounter';
import { createWindBridge, updateWindBridgeLoads, type BridgeLoad, type WindBridge } from './systems/windBridge';
import {
  CombatSkill,
  NpcId,
  DevUnitKind,
  GameScreenState,
  PlayerSaveData,
  RegionId,
} from './types';
import { REGIONS } from './worldData';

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
  private windBridge?: WindBridge;
  private ambientMotes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }> = [];

  private meleeAttackOrder: { uid: number; jump?: MeleeJumpPlan } | undefined;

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
        yasuoAnimOverride: 'auto',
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
      getChampion: () => (this.state.dev.isDevMode ? this.state.dev.champion : 'yasuo'),
      getViewportSize: () => ({
        viewW: this.canvas.clientWidth || window.innerWidth,
        viewH: this.canvas.clientHeight || window.innerHeight,
      }),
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
    return !this.inputPaused && canOpenAreliaShop(this.state);
  }

  public finishAreliaIntro(): boolean {
    return finishAreliaIntro(this.state);
  }

  public canOpenIreliaShop() { return !this.inputPaused && canOpenIreliaShop(this.state); }

  public canOpenShenShop() { return !this.inputPaused && canOpenShenShop(this.state); }

  public buyIoniaGear(key: 'blade' | 'guard') { return buyIoniaGear(this.state, key); }

  public getNpcDialogue(npcId: NpcId) {
    const npc = REGIONS[this.state.save.currentRegion].npcs.find((npc) => npc.id === npcId);
    if (!npc) return null;
    return {
      name: npc.name,
      line: npc.dialog,
      x: npc.x - this.state.cameraX,
      y: npc.y - this.state.cameraY - 114,
    };
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      soundFX.setYasuoWindWallActive(false);
      this.cancelMeleeOrder();
      this.heldKeys.clear();
      this.justPressedKeys.clear();
    }
  }

  private cancelMeleeOrder(): void {
    if (this.meleeAttackOrder && this.state.player.dashingTimer <= 0) this.state.player.vx = 0;
    this.meleeAttackOrder = undefined;
  }

  private isManualCombatInput(code: string): boolean {
    return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'MobileDrop', 'KeyQ', 'KeyW', 'KeyE', 'KeyR'].includes(code);
  }

  private handleAttackPointer = (e: PointerEvent): void => {
    const s = this.state;
    if (e.button !== 0 || !e.isPrimary || this.inputPaused || s.gameState !== 'PLAYING' ||
        !s.meleeTargetingEnabled || s.getChampion() === 'karma' || (s.dev.isDevMode && s.dev.panelOpen) ||
        (s.bridgeAssist && !s.bridgeAssist.opened)) return;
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
    this.meleeAttackOrder = { uid: target.uid };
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

    if (this.state.gameState === 'PLAYING' && code === 'KeyP' &&
        !e.ctrlKey && !e.altKey && !e.metaKey && !(this.state.dev.isDevMode && this.state.dev.panelOpen)) {
      e.preventDefault();
      if (!e.repeat) this.state.callbacks.onOpenNearbyShop?.();
      return;
    }

    if (code === 'Escape') {
      if (this.state.gameState === 'PLAYING') {
        this.setGameState('PAUSED');
        soundFX.playUiClick();
      }
      return;
    }

    if (this.state.gameState !== 'PLAYING') return;
    if (this.isManualCombatInput(code)) this.cancelMeleeOrder();

    if ((code === 'Backquote' || e.key === String.fromCharCode(96)) && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey &&
        hasBasicTargeting(this.state.getChampion()) &&
        !(this.state.dev.isDevMode && this.state.dev.panelOpen)) {
      e.preventDefault();
      if (!e.repeat) {
        const s = this.state;
        this.cancelMeleeOrder();
        s.rangedBasicTargetUid = cycleRangedBasicTarget(s.getChampion(), s.player,
          s.enemies.filter(e => isBasicTargetable(s, e)), s.rangedBasicTargetUid, {
            x: s.cameraX, y: s.cameraY, width: s.getViewportSize().viewW, height: s.getViewportSize().viewH,
          });
      }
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
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      if (this.state.hudVitalDirty) this.emitHud();
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setGameState(state: GameScreenState): void {
    if (state !== 'PLAYING') soundFX.setYasuoWindWallActive(false);
    this.cancelMeleeOrder();
    if (state === 'TITLE_MENU' && this.state.dev.isDevMode) {
      this.state.dev.isDevMode = false;
      this.state.dev.panelOpen = false;
      this.state.dev.timeScale = 1;
      this.state.dev.yasuoAnimOverride = 'auto';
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
      this.state.dev.panelOpen = false;
      this.state.dev.timeScale = 1;
      this.state.dev.yasuoAnimOverride = 'auto';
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
    soundFX.playUiClick();
    switchDevChampion(this.state, 'yasuo');
    this.state.dev.isDevMode = false;
    this.state.dev.panelOpen = false;
    this.state.dev.timeScale = 1;
    this.state.dev.yasuoAnimOverride = 'auto';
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
  public clearDevEnemies(): void { clearDevEnemies(this.state); }
  public triggerDevUnitAttack(): void { triggerDevUnitAttack(this.state); }
  public triggerDevUnitAirborne(): void { triggerDevUnitAirborne(this.state); }
  public setDevYasuoAnim(anim: YasuoAnimName | 'auto'): void { setDevYasuoAnim(this.state, anim); }
  public setDevConfig(opts: Parameters<typeof setDevConfig>[1]): void { setDevConfig(this.state, opts); }
  public setDevPanelOpen(open: boolean): void { setDevPanelOpen(this.state, open); }
  public resetDevPlayerState(): void { resetDevPlayerState(this.state); }
  public clearDevLogs(): void { clearDevLogs(this.state); }
  public respawnInVillage(): void {
    respawnInVillage(this.state, (kind) => startDevDuel(this.state, kind));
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
    const stats = computeChampionStats(this.state.save.level, this.state.getChampion());
    const p = this.state.player;
    p.maxHp = stats.maxHp;
    p.maxCdQ = stats.maxCdQ;
    if (restoreFull) {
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
    this.state.rangedBasicTargetUid = undefined;
    const deck = regionId === 'ionia_bridge' ? region.platforms.find((p) => p.style === 'bridge') : undefined;
    this.windBridge = deck ? createWindBridge(deck) : undefined;
    this.state.save.currentRegion = regionId;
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
    this.state.duelStunTimer = 0;
    this.state.duelStunnedUntilLanding = false;

    const p = this.state.player;
    p.x = spawnOverride ? spawnOverride.x : region.spawnX;
    p.y = (spawnOverride ? spawnOverride.y : region.spawnY) - p.h;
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

  public triggerSkillFromUi(skill: CombatSkill | 'HP' | 'INTERACT'): void {
    if (skill !== 'HP' && skill !== 'INTERACT') this.cancelMeleeOrder();
    if (this.state.gameState !== 'PLAYING' || (this.state.bridgeAssist && !this.state.bridgeAssist.opened)) return;
    if ((this.state.duelKnockup > 0 || this.state.duelStunnedUntilLanding || (this.state.duelStunTimer ?? 0) > 0) &&
      (skill === 'Q' || skill === 'W' || skill === 'E' || skill === 'R')) {
      return;
    }
    const champ = this.state.getChampion();
    if (champ !== 'karma' && skill !== 'HP' && skill !== 'INTERACT') {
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
      tryCastAllyChampionSkill(this.state, skill);
      return;
    }
    if (skill === 'Q') tryCastQ(this.state);
    else if (skill === 'W') tryCastW(this.state);
    else if (skill === 'E') tryCastE(this.state);
    else if (skill === 'R') tryCastR(this.state);
    else if (skill === 'HP') useHpPotion(this.state);
    else if (skill === 'INTERACT') tryInteract(this.state);
  }

  public setTouchKey(code: string, down: boolean): void {
    if (down) {
      if (this.isManualCombatInput(code)) this.cancelMeleeOrder();
      if (!this.heldKeys.has(code)) {
        this.justPressedKeys.add(code);
      }
      this.heldKeys.add(code);
    } else {
      this.heldKeys.delete(code);
    }
  }

  public buyPotion(type: 'hp'): { ok: boolean; message: string } {
    return buyPotion(this.state, type);
  }

  public upgradeHpPotion(): { ok: boolean; message: string } {
    return upgradeHpPotion(this.state);
  }

  public travelToRegion(regionId: RegionId): boolean {
    return travelToRegion(this.state, regionId);
  }

  private update(rawDt: number): void {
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
        this.setGameState('GAME_OVER');
      }
      return;
    }

    this.updateCooldowns(dt);
    this.handleInputs(dt);
    if (this.state.getChampion() === 'yone') updateYoneCombat(this.state, dt);
    else if (isPlayableIonianAlly(this.state.getChampion())) updateAllyChampionCombat(this.state, dt);
    if (this.state.getChampion() === 'zed') updateZed(this.state, dt);
    const wasGrounded = p.onGround;
    const beforeWalkX = p.x;
    const approachSpeed = this.windBridge && !wasGrounded ? Math.max(0, p.vy) : 0;
    updatePlayerPhysics(this.state, dt);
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
    if (region.resetOnFall && p.y > region.height + 12) {
      // Retry traversal without a death penalty or resetting the quest.
      p.x = region.spawnX;
      p.y = region.spawnY - p.h;
      p.vx = p.vy = p.dashingTimer = 0;
      p.onGround = true;
      p.jumpsLeft = 1;
      this.state.jumpBufferTimer = 0;
      this.state.showBanner('Thử lại từ đầu đoạn đường.');
    }
    updateUltSequence(this.state, dt);
    updateBridgeEncounter(this.state, dt);
    const enemyFallSpeeds = this.windBridge
      ? new Map(
          this.state.enemies
            .filter((e) => !e.dead && !e.onGround)
            .map((e) => [e.uid, Math.max(0, e.vy)])
        )
      : undefined;
    updateEnemies(this.state, dt);
    if (this.windBridge) {
      const loads: BridgeLoad[] = [
        { body: p, landingSpeed: p.onGround ? approachSpeed : 0, weightScale: 1 },
      ];
      for (const e of this.state.enemies) {
        if (e.dead) continue;
        const fallSpeed = enemyFallSpeeds?.get(e.uid) ?? 0;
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
            body: { x: ally.x - ally.w / 2, y: ally.y, w: ally.w, h: ally.h, onGround: true },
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
    p.cdQ = Math.max(0, p.cdQ - dt);
    p.cdW = Math.max(0, p.cdW - dt);
    p.cdE = Math.max(0, p.cdE - dt);
    p.cdR = Math.max(0, p.cdR - dt);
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
      this.state.getChampion() === 'yasuo' ? p.passiveMaxCd : 0);
    this.state.yone.shield = defense.shield;
    this.state.yone.shieldTimer = defense.shieldTimer;
    if (this.state.getChampion() === 'yone' && previousShieldTimer > 0 && defense.shieldTimer <= 0) soundFX.playYoneGameSfx('wShieldEnd');
    if (this.state.getChampion() === 'yasuo' && previousShieldTimer > 0 && defense.shieldTimer <= 0) soundFX.playYasuoSfx('shieldOff');
    p.passiveCd = defense.passiveCd;
    if (previousShield !== defense.shield) this.state.hudVitalDirty = true;
    p.q3ReadyFadeTimer = Math.max(0, p.q3ReadyFadeTimer - dt);

    for (const enemy of this.state.enemies) {
      enemy.markedByETimer = Math.max(0, enemy.markedByETimer - dt);
    }

    if (p.qStacks > 0) {
      p.qStackTimer -= dt;
      if (p.qStackTimer <= 0) {
        if (p.qStacks >= 2) p.q3ReadyFadeTimer = 0.24;
        p.qStacks = 0;
      }
    }

    const region = REGIONS[this.state.save.currentRegion];
    if (region.isSafeZone && !this.state.enemies.some((enemy) => enemy.bot && !enemy.dead)) {
      p.hp = Math.min(p.maxHp, p.hp + 18 * dt);
    }

    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
  }

  private handleInputs(dt: number): void {
    const p = this.state.player;
    if ((this.state.bridgeAssist && !this.state.bridgeAssist.opened) || p.ultTimer > 0 || this.state.yone.action?.kind === 'eBack' || this.state.duelKnockup > 0 || this.state.duelStunnedUntilLanding || (this.state.duelStunTimer ?? 0) > 0) {
      return;
    }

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
        p.vx = moveDir * MOVE_SPEED * speedBoost;
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      }

      if (this.state.jumpBufferTimer > 0) {
        if (p.onGround || this.state.coyoteTimer > 0) {
          p.vy = -JUMP_SPEED;
          p.onGround = false;
          p.jumpsLeft = 1;
          this.state.coyoteTimer = 0;
          this.state.jumpBufferTimer = 0;
          p.scaleX = 0.84;
          p.scaleY = 1.18;
          soundFX.playJump();
          spawnBurst(this.state, p.x + p.w / 2, p.y + p.h, '#99f6e4', 6, 90);
        } else if (canUseSecondJump(p.jumpsLeft, p.vy)) {
          p.vy = -DOUBLE_JUMP_SPEED;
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
    if (this.justPressedKeys.has('KeyW')) this.triggerSkillFromUi('W');
    if (this.justPressedKeys.has('KeyE')) this.triggerSkillFromUi('E');
    if (this.justPressedKeys.has('KeyR')) this.triggerSkillFromUi('R');
    const manualMove = left || right || down || jumpPressed || this.justPressedKeys.has('MobileDrop');
    const skillPressed = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].some(code => this.justPressedKeys.has(code));
    this.handleBasicAttackInput(dt, manualMove || rooted, skillPressed);
    if (this.justPressedKeys.has('Digit1')) useHpPotion(this.state);
    if (this.justPressedKeys.has('KeyF') || this.justPressedKeys.has('Enter')) tryInteract(this.state);
  }

  private fireBasicAttack(): boolean {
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
    const pressed = this.justPressedKeys.has('KeyA');
    const held = this.heldKeys.has('KeyA');
    if (skillPressed) { this.cancelMeleeOrder(); return; }
    if (manualMove) this.meleeAttackOrder = undefined;
    const target = getLockedBasicTarget(s);
    if (champ !== 'karma' && target && pressed && !manualMove) this.meleeAttackOrder = { uid: target.uid };

    const order = this.meleeAttackOrder;
    if (order) {
      if (p.dashingTimer > 0 || p.attackAnimTimer > 0 || p.wAnimTimer > 0 || s.yone.action) return;
      if (order.jump?.launched && !p.onGround) {
        const gap = order.jump.landingX - (p.x + p.w / 2);
        p.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, gap / Math.max(dt, 1e-6)));
        return;
      }
      if (!target || target.uid !== order.uid) { this.cancelMeleeOrder(); return; }
      if (!p.onGround) return;
      if (order.jump?.launched) order.jump = undefined;
      if (isMeleeBasicInRange(champ, p, target)) {
        p.vx = 0;
        if (this.fireBasicAttack()) this.meleeAttackOrder = undefined;
        return;
      }

      const walk = getMeleeApproachVelocity(s, target, dt);
      if (walk !== undefined) {
        order.jump = undefined;
        p.vx = walk;
        if (walk) p.facing = walk > 0 ? 1 : -1;
        return;
      }
      if (order.jump && Math.abs(order.jump.launchY - (p.y + p.h)) > 1) order.jump = undefined;
      const plan = order.jump ??= findMeleeJumpPlan(s, target, dt);
      if (!plan) { this.cancelMeleeOrder(); return; }
      const gap = plan.launchX - (p.x + p.w / 2);
      if (Math.abs(gap) > 0.75) {
        p.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, gap / Math.max(dt, 1e-6)));
        p.facing = gap >= 0 ? 1 : -1;
        return;
      }
      plan.launched = true;
      const travel = plan.landingX - (p.x + p.w / 2);
      p.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, travel / Math.max(dt, 1e-6)));
      p.facing = travel >= 0 ? 1 : -1;
      p.vy = plan.dropThrough ? 0 : -JUMP_SPEED;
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
        devYasuoAnimOverride: this.state.dev.isDevMode ? this.state.dev.yasuoAnimOverride : 'auto',
      },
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
      particles: this.state.particles,
      floatingTexts: this.state.floatingTexts,
      portalLockReason: (portal) => getPortalLockReason(this.state, portal),
      ambientMotes: this.ambientMotes,
    };

    renderGameWorld(this.ctx, viewW, viewH, worldState);
  }
}

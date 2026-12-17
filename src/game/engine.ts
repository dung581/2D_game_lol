import { soundFX } from './audio';
import { renderGameWorld, RenderWorldState, selectYasuoAnimFrame } from './renderer';
import { createInitialSave, loadSaveData, writeSaveData } from './save';
import { YasuoAnimName, yasuoSprites } from './sprites';
import {
  DevDamageLogEntry,
  DropItem,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  GameScreenState,
  HudSnapshot,
  Particle,
  PlayerSaveData,
  Portal,
  Projectile,
  RegionId,
  SlashArcEffect,
  TornadoProjectile,
  WindWallEntity,
} from './types';
import {
  ARMOR_TIERS,
  ENEMY_TEMPLATES,
  QUESTS,
  REGIONS,
  SWEEPING_BLADE,
  WEAPON_TIERS,
} from './worldData';

const GRAVITY = 1580;
const MOVE_SPEED = 320;
const JUMP_SPEED = 620;
const DOUBLE_JUMP_SPEED = 560;
const Q3_KNOCKUP_SPEED = 320;
const Q3_STUN_DURATION = 0.75;
const LAST_BREATH_MANA_COST = 35;
const LAST_BREATH_AIRBORNE_RANGE = 440;

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameStateChange: (state: GameScreenState) => void;
  onOpenNpc: (npcId: 'elder_souma' | 'merchant_kenji') => void;
  onToggleMap: () => void;
  onToggleBag: () => void;
}

export class YasuoGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private hudSyncTimer = 0;

  private gameState: GameScreenState = 'TITLE_MENU';
  private save: PlayerSaveData;

  // Dev Sandbox Mode State (never writes to localStorage)
  private isDevMode = false;
  private devSelectedUnit: 'yasuo' | EnemyKind = 'wasteland_stalker';
  private devTimeScale = 1;
  private devGodMode = true;
  private devNoCooldown = true;
  private devEnemyAiActive = false;
  private devYasuoAnimOverride: YasuoAnimName | 'auto' = 'auto';
  private devDamageLogs: DevDamageLogEntry[] = [];
  private devLastDamageDealt = 0;
  private devTotalDamageDealt = 0;
  private devLastDamageTaken = 0;
  private devTotalDamageTaken = 0;
  private devLogUid = 1;

  // Input state
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private inputPaused = false;

  // World & Camera
  private cameraX = 0;
  private cameraY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  // Player Physics & Combat
  private player = {
    x: 260,
    y: 620,
    w: 38,
    h: 68,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    onGround: false,
    jumpsLeft: 2,
    dropThroughTimer: 0,
    scaleX: 1,
    scaleY: 1,
    hp: 200,
    maxHp: 200,
    mp: 120,
    maxMp: 120,
    passiveCd: 0,
    passiveMaxCd: 18,
    hitFlashTimer: 0,
    invulnTimer: 0,
    dashingTimer: 0,
    wAnimTimer: 0,
    dashVx: 0,
    ultTimer: 0,
    ultSlashStep: 0,
    ultTargets: [] as EnemyEntity[],
    ultStartX: 0,
    ultStartY: 0,
    ultAirX: 0,
    ultAirY: 0,
    ultGroundY: 0,
    armorPenTimer: 0,
    windBuffTimer: 0,
    attackAnimTimer: 0,
    attackAnimKind: 'q1' as 'q1' | 'q2' | 'q3' | 'eq' | 'w' | 'e' | 'r',
    qStacks: 0,
    qStackTimer: 0,
    cdQ: 0,
    maxCdQ: 0.65,
    cdW: 0,
    maxCdW: 8.5,
    cdE: 0,
    maxCdE: SWEEPING_BLADE.missCooldown,
    cdR: 0,
    maxCdR: 13.0,
    defeatTimer: 0,
    scarfPoints: [] as Array<{ x: number; y: number }>,
    afterimages: [] as Array<{ x: number; y: number; facing: 1 | -1; alpha: number; anim: YasuoAnimName; frameIndex: number }>,
  };

  // Entities
  private nextEnemyUid = 1;
  private enemies: EnemyEntity[] = [];
  private respawnTimers: Array<{ spawnIndex: number; timer: number }> = [];
  private projectiles: Projectile[] = [];
  private tornadoes: TornadoProjectile[] = [];
  private windWalls: WindWallEntity[] = [];
  private slashArcs: SlashArcEffect[] = [];
  private drops: DropItem[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientMotes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }> = [];

  private victoryShownOnce = false;
  private tutorialFlags = {
    moved: false,
    qTornado: false,
    windWall: false,
    dash: false,
    ult: false,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.save = loadSaveData() || createInitialSave();
    this.victoryShownOnce = this.save.bossesDefeated.includes('boss_azir');
    yasuoSprites.ensureLoaded();
    this.recalcPlayerStats(true);
    this.initAmbientMotes();
    this.loadRegion(this.save.currentRegion);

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
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.resizeCanvas);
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
    this.heldKeys.clear();
    this.justPressedKeys.clear();
  };

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.heldKeys.clear();
      this.justPressedKeys.clear();
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (this.inputPaused) {
      return;
    }

    if (code === 'Escape') {
      if (this.gameState === 'PLAYING') {
        this.setGameState('PAUSED');
        soundFX.playUiClick();
      } else if (this.gameState === 'PAUSED') {
        this.setGameState('PLAYING');
        soundFX.playUiClick();
      }
      return;
    }

    if (this.gameState === 'TITLE_MENU') {
      if (code === 'Enter' || code === 'Space') {
        this.startOrContinueGame();
      }
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    if (!this.heldKeys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.heldKeys.add(code);

    if (code === 'KeyM') {
      this.callbacks.onToggleMap();
    } else if (code === 'KeyB') {
      this.callbacks.onToggleBag();
    }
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
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setGameState(state: GameScreenState): void {
    if (state === 'TITLE_MENU' && this.isDevMode) {
      this.isDevMode = false;
      this.devTimeScale = 1;
      this.devYasuoAnimOverride = 'auto';
      this.save = loadSaveData() || createInitialSave();
      this.recalcPlayerStats(true);
      this.loadRegion(this.save.currentRegion);
    }
    this.gameState = state;
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.callbacks.onGameStateChange(state);
    this.emitHud();
  }

  private persistSave(): void {
    if (!this.isDevMode) {
      writeSaveData(this.save);
    }
  }

  public startOrContinueGame(): void {
    soundFX.playUiClick();
    if (this.isDevMode) {
      this.isDevMode = false;
      this.devTimeScale = 1;
      this.devYasuoAnimOverride = 'auto';
      this.save = loadSaveData() || createInitialSave();
      this.recalcPlayerStats(true);
      this.loadRegion(this.save.currentRegion);
    }
    this.setGameState('PLAYING');
    if (this.save.currentRegion === 'wasteland_prologue' && this.save.questIndex === 0) {
      this.showBanner('Đèo Gió Hoang Vắng · Hạ 3 kẻ truy sát để mở đường về Ionia');
    } else {
      this.showBanner(REGIONS[this.save.currentRegion].name);
    }
  }

  public startNewGame(): void {
    soundFX.playUiClick();
    this.isDevMode = false;
    this.devTimeScale = 1;
    this.devYasuoAnimOverride = 'auto';
    this.save = createInitialSave();
    this.victoryShownOnce = false;
    this.tutorialFlags = { moved: false, qTornado: false, windWall: false, dash: false, ult: false };
    this.persistSave();
    this.recalcPlayerStats(true);
    this.loadRegion('wasteland_prologue');
    this.setGameState('PLAYING');
    this.showBanner('Đèo Gió Hoang Vắng · Hạ 3 kẻ truy sát để mở đường về Ionia');
  }

  public startDevMode(): void {
    soundFX.playUiClick();
    this.isDevMode = true;
    this.devSelectedUnit = 'wasteland_stalker';
    this.devTimeScale = 1;
    this.devGodMode = true;
    this.devNoCooldown = true;
    this.devEnemyAiActive = false;
    this.devYasuoAnimOverride = 'auto';
    this.devDamageLogs = [];
    this.devLastDamageDealt = 0;
    this.devTotalDamageDealt = 0;
    this.devLastDamageTaken = 0;
    this.devTotalDamageTaken = 0;

    this.save = {
      ...createInitialSave(),
      level: 5,
      gold: 9999,
      hpPotions: 99,
      mpPotions: 99,
      windElixirs: 99,
      weaponTier: 1,
      armorTier: 1,
      currentRegion: 'ionia_village',
      unlockedRegions: ['wasteland_prologue', 'ionia_village', 'ionia_forest', 'noxus_bastion', 'shurima_ruins'],
    };
    this.recalcPlayerStats(true);
    this.loadRegion('ionia_village', { x: 640, y: 700 });
    this.enemies = [];
    this.respawnTimers = [];
    this.spawnDevEnemyAtFront(this.devSelectedUnit);
    this.setGameState('PLAYING');
    this.showBanner('Chế Độ Dev · Chọn Unit để test Animation & Damage');
  }

  public selectDevUnit(unit: 'yasuo' | EnemyKind): void {
    if (!this.isDevMode) return;
    this.devSelectedUnit = unit;
    this.projectiles = [];
    if (unit === 'yasuo') {
      if (this.enemies.filter((e) => !e.dead).length === 0) {
        this.spawnDevEnemyAtFront('dummy');
      }
    } else {
      this.devYasuoAnimOverride = 'auto';
      this.enemies = [];
      this.respawnTimers = [];
      this.spawnDevEnemyAtFront(unit);
    }
    this.emitHud();
  }

  private spawnDevEnemyAtFront(kind: EnemyKind): void {
    const region = REGIONS[this.save.currentRegion];
    const tmpl = ENEMY_TEMPLATES[kind];
    const px = this.player.x + this.player.w / 2;
    const distance = tmpl.attackType === 'ranged' || tmpl.attackType === 'summon' ? 240 : 180;
    const spawnX = Math.max(80, Math.min(region.width - 80, px + this.player.facing * distance));
    const groundY = region.groundY;
    this.spawnEnemyFromTemplate(-1, kind, spawnX, groundY, Math.max(40, spawnX - 180), Math.min(region.width - 40, spawnX + 180));
    const spawned = this.enemies[this.enemies.length - 1];
    if (spawned) {
      spawned.facing = px >= spawnX ? 1 : -1;
      spawned.attackCooldown = 0;
    }
  }

  public spawnDevSelectedEnemy(): void {
    if (!this.isDevMode) return;
    const kind: EnemyKind = this.devSelectedUnit === 'yasuo' ? 'dummy' : this.devSelectedUnit;
    this.spawnDevEnemyAtFront(kind);
    this.emitHud();
  }

  public clearDevEnemies(): void {
    if (!this.isDevMode) return;
    this.enemies = [];
    this.respawnTimers = [];
    this.projectiles = [];
    this.emitHud();
  }

  public triggerDevUnitAttack(): void {
    if (!this.isDevMode) return;
    if (this.devSelectedUnit === 'yasuo') {
      this.devYasuoAnimOverride = 'auto';
      this.tryCastQ();
      this.emitHud();
      return;
    }

    let targets = this.enemies.filter((e) => !e.dead && !e.isDummy && e.kind === this.devSelectedUnit);
    if (targets.length === 0) {
      this.spawnDevEnemyAtFront(this.devSelectedUnit);
      targets = this.enemies.filter((e) => !e.dead && !e.isDummy && e.kind === this.devSelectedUnit);
    }

    const px = this.player.x + this.player.w / 2;
    for (const e of targets) {
      const ex = e.x + e.w / 2;
      e.facing = px >= ex ? 1 : -1;
      e.airborneTimer = 0;
      e.suspendedTimer = 0;
      e.attackCooldown = 0;
      // If melee unit is too far to connect, step it neatly into strike reach so user sees full animation + hit damage
      const strikeReach = e.isBoss ? 105 : 74;
      if ((e.attackType === 'melee' || e.attackType === 'leap') && Math.abs(px - ex) > strikeReach) {
        const dirToEnemy = ex >= px ? 1 : -1;
        e.x = px + dirToEnemy * (strikeReach - 14) - e.w / 2;
        e.facing = px >= e.x + e.w / 2 ? 1 : -1;
      }
      e.aiState = 'windup';
      e.aiTimer = Math.max(0.22, e.telegraphDuration);
    }
    this.emitHud();
  }

  public triggerDevUnitAirborne(): void {
    if (!this.isDevMode) return;
    for (const e of this.enemies) {
      if (!e.dead) {
        e.airborneTimer = 1.35;
        if (!e.isDummy) {
          e.vy = -510;
          e.onGround = false;
        }
      }
    }
    this.emitHud();
  }

  public setDevYasuoAnim(anim: YasuoAnimName | 'auto'): void {
    if (!this.isDevMode) return;
    this.devSelectedUnit = 'yasuo';
    this.devYasuoAnimOverride = anim;

    const p = this.player;
    if (anim === 'wind_wall') {
      const wallW = 24;
      const wallH = 126;
      const wallX = p.facing === 1 ? p.x + p.w + 34 : p.x - 34 - wallW;
      const wallY = p.y + p.h - wallH + 6;
      this.windWalls = [{ x: wallX, y: wallY, w: wallW, h: wallH, facing: p.facing, life: 3.8, maxLife: 3.8 }];
    } else if (anim === 'q3_aura') {
      p.qStacks = 2;
      p.qStackTimer = 12;
    } else if (anim === 'q3_tornado') {
      this.tornadoes.push({
        x: p.x + p.w / 2 + p.facing * 26,
        y: p.y + p.h * 0.48,
        vx: p.facing * 420,
        radius: 52,
        life: 1.6,
        damage: this.getBaseAttackDamage() * 1.45,
        hitIds: new Set<number>(),
        rotation: 0,
      });
    }
    this.emitHud();
  }

  public setDevConfig(opts: {
    level?: number;
    weaponTier?: number;
    armorTier?: number;
    timeScale?: number;
    godMode?: boolean;
    noCooldown?: boolean;
    enemyAiActive?: boolean;
    regionId?: RegionId;
  }): void {
    if (!this.isDevMode) return;
    if (typeof opts.level === 'number') {
      this.save.level = Math.max(1, Math.min(20, opts.level));
      this.recalcPlayerStats(true);
    }
    if (typeof opts.weaponTier === 'number') {
      this.save.weaponTier = Math.max(0, Math.min(WEAPON_TIERS.length - 1, opts.weaponTier));
    }
    if (typeof opts.armorTier === 'number') {
      this.save.armorTier = Math.max(0, Math.min(ARMOR_TIERS.length - 1, opts.armorTier));
      this.recalcPlayerStats(true);
    }
    if (typeof opts.timeScale === 'number') {
      this.devTimeScale = opts.timeScale;
    }
    if (typeof opts.godMode === 'boolean') {
      this.devGodMode = opts.godMode;
    }
    if (typeof opts.noCooldown === 'boolean') {
      this.devNoCooldown = opts.noCooldown;
      if (this.devNoCooldown) {
        this.player.cdQ = 0;
        this.player.cdW = 0;
        this.player.cdE = 0;
        this.player.cdR = 0;
      }
    }
    if (typeof opts.enemyAiActive === 'boolean') {
      this.devEnemyAiActive = opts.enemyAiActive;
    }
    if (opts.regionId && opts.regionId !== this.save.currentRegion) {
      this.loadRegion(opts.regionId, { x: 640, y: REGIONS[opts.regionId].groundY });
      this.enemies = [];
      this.respawnTimers = [];
      if (this.devSelectedUnit !== 'yasuo') {
        this.spawnDevEnemyAtFront(this.devSelectedUnit);
      }
    }
    this.emitHud();
  }

  public resetDevPlayerState(): void {
    if (!this.isDevMode) return;
    this.recalcPlayerStats(true);
    this.player.cdQ = 0;
    this.player.cdW = 0;
    this.player.cdE = 0;
    this.player.cdR = 0;
    this.player.passiveCd = 0;
    this.player.invulnTimer = 0;
    this.devDamageLogs = [];
    this.devLastDamageDealt = 0;
    this.devTotalDamageDealt = 0;
    this.devLastDamageTaken = 0;
    this.devTotalDamageTaken = 0;
    this.emitHud();
  }

  public clearDevLogs(): void {
    this.devDamageLogs = [];
    this.devLastDamageDealt = 0;
    this.devTotalDamageDealt = 0;
    this.devLastDamageTaken = 0;
    this.devTotalDamageTaken = 0;
    this.emitHud();
  }

  private pushDevLog(entry: Omit<DevDamageLogEntry, 'id' | 'timeSec'>): void {
    if (!this.isDevMode) return;
    this.devDamageLogs.unshift({
      ...entry,
      id: this.devLogUid++,
      timeSec: Number(this.time.toFixed(1)),
    });
    if (this.devDamageLogs.length > 8) {
      this.devDamageLogs.length = 8;
    }
  }

  public respawnInVillage(): void {
    soundFX.playPortal();
    this.recalcPlayerStats(true);
    const targetRegion = this.save.unlockedRegions.includes('ionia_village')
      ? 'ionia_village'
      : 'wasteland_prologue';
    this.loadRegion(targetRegion);
    this.setGameState('PLAYING');
    this.showBanner(
      targetRegion === 'ionia_village'
        ? 'Hồi sinh tại Làng Cổ Ionia'
        : 'Hồi sinh tại Đèo Gió Hoang Vắng'
    );
  }

  public getSaveSnapshot(): PlayerSaveData {
    return { ...this.save };
  }

  private recalcPlayerStats(restoreFull = false): void {
    const armor = ARMOR_TIERS[this.save.armorTier] || ARMOR_TIERS[0];
    this.player.maxHp = 180 + (this.save.level - 1) * 42 + armor.hpBonus;
    this.player.maxMp = 110 + (this.save.level - 1) * 18;
    if (restoreFull) {
      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      this.player.passiveCd = 0;
      this.player.defeatTimer = 0;
      this.player.windBuffTimer = 0;
      this.player.wAnimTimer = 0;
      this.player.attackAnimTimer = 0;
    } else {
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
      this.player.mp = Math.min(this.player.mp, this.player.maxMp);
    }
  }

  private getBaseAttackDamage(): number {
    const weapon = WEAPON_TIERS[this.save.weaponTier] || WEAPON_TIERS[0];
    const base = 24 + (this.save.level - 1) * 9 + weapon.atkBonus;
    return this.player.windBuffTimer > 0 ? Math.round(base * 1.25) : base;
  }

  private getDefense(): number {
    const armor = ARMOR_TIERS[this.save.armorTier] || ARMOR_TIERS[0];
    return (this.save.level - 1) * 2 + armor.defBonus;
  }

  public loadRegion(regionId: RegionId, spawnOverride?: { x: number; y: number }): void {
    const region = REGIONS[regionId];
    this.save.currentRegion = regionId;
    if (!this.save.unlockedRegions.includes(regionId)) {
      this.save.unlockedRegions.push(regionId);
    }
    this.persistSave();

    this.player.x = spawnOverride ? spawnOverride.x : region.spawnX;
    this.player.y = (spawnOverride ? spawnOverride.y : region.spawnY) - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashingTimer = 0;
    this.player.wAnimTimer = 0;
    this.player.attackAnimTimer = 0;
    this.player.ultTimer = 0;
    this.player.scarfPoints = Array.from({ length: 6 }, () => ({
      x: this.player.x + this.player.w / 2,
      y: this.player.y + 18,
    }));

    this.enemies = [];
    this.respawnTimers = [];
    this.projectiles = [];
    this.tornadoes = [];
    this.windWalls = [];
    this.slashArcs = [];
    this.drops = [];
    this.particles = [];
    this.floatingTexts = [];

    region.spawns.forEach((sp, index) => {
      this.spawnEnemyFromTemplate(index, sp.kind, sp.x, sp.y, sp.patrolMinX, sp.patrolMaxX);
    });

    this.emitHud();
  }

  private spawnEnemyFromTemplate(
    spawnIndex: number,
    kind: EnemyKind,
    x: number,
    y: number,
    patrolMinX: number,
    patrolMaxX: number
  ): void {
    const tmpl = ENEMY_TEMPLATES[kind];
    const left = x - tmpl.w / 2;
    const onGround = REGIONS[this.save.currentRegion].platforms.some(
      (plat) => y === plat.y && left + tmpl.w > plat.x + 4 && left < plat.x + plat.w - 4
    );
    this.enemies.push({
      uid: this.nextEnemyUid++,
      spawnIndex,
      kind,
      name: tmpl.name,
      isBoss: tmpl.isBoss,
      isDummy: Boolean(tmpl.isDummy),
      x: left,
      y: y - tmpl.h,
      vx: 0,
      vy: 0,
      w: tmpl.w,
      h: tmpl.h,
      facing: -1,
      hp: tmpl.hp,
      maxHp: tmpl.hp,
      atk: tmpl.atk,
      expReward: tmpl.expReward,
      goldReward: tmpl.goldReward,
      patrolMinX,
      patrolMaxX,
      onGround,
      airborneTimer: 0,
      suspendedTimer: 0,
      hitFlashTimer: 0,
      aiState: 'patrol',
      aiTimer: 0,
      attackCooldown: 0.6 + Math.random() * 0.8,
      telegraphDuration: tmpl.telegraphDuration,
      attackType: tmpl.attackType,
      markedByETimer: 0,
      dead: false,
    });
  }

  private showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 3.0;
  }

  public triggerSkillFromUi(skill: 'Q' | 'W' | 'E' | 'R' | 'HP' | 'MP' | 'WIND' | 'INTERACT'): void {
    if (this.gameState !== 'PLAYING') return;
    if (skill === 'Q') this.tryCastQ();
    else if (skill === 'W') this.tryCastW();
    else if (skill === 'E') this.tryCastE();
    else if (skill === 'R') this.tryCastR();
    else if (skill === 'HP') this.useHpPotion();
    else if (skill === 'MP') this.useMpPotion();
    else if (skill === 'WIND') this.useWindElixir();
    else if (skill === 'INTERACT') this.tryInteract();
  }

  public setTouchKey(code: string, down: boolean): void {
    if (down) {
      if (!this.heldKeys.has(code)) {
        this.justPressedKeys.add(code);
      }
      this.heldKeys.add(code);
    } else {
      this.heldKeys.delete(code);
    }
  }

  public buyPotion(type: 'hp' | 'mp' | 'wind'): { ok: boolean; message: string } {
    const cost = type === 'hp' ? 35 : type === 'mp' ? 30 : 45;
    if (this.save.gold < cost) {
      return { ok: false, message: 'Không đủ Vàng!' };
    }
    this.save.gold -= cost;
    if (type === 'hp') this.save.hpPotions += 1;
    else if (type === 'mp') this.save.mpPotions += 1;
    else this.save.windElixirs += 1;
    soundFX.playCoin();
    this.persistSave();
    this.emitHud();
    return {
      ok: true,
      message:
        type === 'hp'
          ? 'Đã mua Bình Máu!'
          : type === 'mp'
          ? 'Đã mua Bình Nội Lực!'
          : 'Đã mua Cuồng Phong Đan!',
    };
  }

  public upgradeWeapon(): { ok: boolean; message: string } {
    const nextTier = this.save.weaponTier + 1;
    if (nextTier >= WEAPON_TIERS.length) {
      return { ok: false, message: 'Kiếm đã đạt cấp tối đa!' };
    }
    const tierInfo = WEAPON_TIERS[nextTier];
    if (this.save.gold < tierInfo.cost) {
      return { ok: false, message: `Cần ${tierInfo.cost} Vàng để rèn ${tierInfo.name}!` };
    }
    this.save.gold -= tierInfo.cost;
    this.save.weaponTier = nextTier;
    soundFX.playLevelUp();
    this.persistSave();
    this.emitHud();
    return { ok: true, message: `Đã rèn thành công ${tierInfo.name}!` };
  }

  public upgradeArmor(): { ok: boolean; message: string } {
    const nextTier = this.save.armorTier + 1;
    if (nextTier >= ARMOR_TIERS.length) {
      return { ok: false, message: 'Giáp đã đạt cấp tối đa!' };
    }
    const tierInfo = ARMOR_TIERS[nextTier];
    if (this.save.gold < tierInfo.cost) {
      return { ok: false, message: `Cần ${tierInfo.cost} Vàng để chế tác ${tierInfo.name}!` };
    }
    this.save.gold -= tierInfo.cost;
    this.save.armorTier = nextTier;
    this.recalcPlayerStats(false);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 90);
    soundFX.playLevelUp();
    this.persistSave();
    this.emitHud();
    return { ok: true, message: `Đã trang bị ${tierInfo.name}!` };
  }

  public travelToRegion(regionId: RegionId): boolean {
    if (!this.save.unlockedRegions.includes(regionId)) return false;
    soundFX.playPortal();
    this.loadRegion(regionId);
    this.showBanner(REGIONS[regionId].name);
    return true;
  }

  private update(rawDt: number): void {
    const dt = this.isDevMode && this.gameState === 'PLAYING' ? rawDt * this.devTimeScale : rawDt;
    this.time += dt;

    // Ambient motes always drift
    for (const mote of this.ambientMotes) {
      mote.x += mote.speedX * dt;
      mote.y += mote.speedY * dt;
    }

    if (this.gameState !== 'PLAYING') {
      this.justPressedKeys.clear();
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    // Hitstop freeze for heavy impacts (still decay shake & flash)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      this.justPressedKeys.clear();
      return;
    }

    // Play knockdown animation briefly when HP hits 0 before showing Game Over modal
    if (this.player.hp <= 0) {
      this.player.defeatTimer += dt;
      this.player.vx = 0;
      this.updatePlayerPhysics(dt);
      this.updateEffects(dt);
      this.updateCamera(dt);
      this.justPressedKeys.clear();
      if (this.player.defeatTimer >= 0.85) {
        this.setGameState('GAME_OVER');
      }
      return;
    }

    this.updateCooldowns(dt);
    this.handleInputs(dt);
    this.updatePlayerPhysics(dt);
    this.updateUltSequence(dt);
    this.updateEnemies(dt);
    this.updateRespawns(dt);
    this.updateTornadoes(dt);
    this.updateWindWalls(dt);
    this.updateProjectiles(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    // Clear edge-triggered keys
    this.justPressedKeys.clear();

    // Sync HUD at ~15Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateCooldowns(dt: number): void {
    const p = this.player;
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
    p.windBuffTimer = Math.max(0, p.windBuffTimer - dt);
    p.passiveCd = Math.max(0, p.passiveCd - dt);

    for (const enemy of this.enemies) {
      enemy.markedByETimer = Math.max(0, enemy.markedByETimer - dt);
    }

    if (p.qStacks > 0) {
      p.qStackTimer -= dt;
      if (p.qStackTimer <= 0) {
        p.qStacks = 0;
      }
    }

    // Passive MP & Safe Zone HP regen
    const region = REGIONS[this.save.currentRegion];
    p.mp = Math.min(p.maxMp, p.mp + 5.5 * dt);
    if (region.isSafeZone) {
      p.hp = Math.min(p.maxHp, p.hp + 18 * dt);
    }

    // Relax squash & stretch
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
  }

  private handleInputs(dt: number): void {
    const p = this.player;
    if (p.ultTimer > 0) return;

    const left = this.heldKeys.has('ArrowLeft');
    const right = this.heldKeys.has('ArrowRight');
    const down = this.heldKeys.has('ArrowDown');

    const jumpPressed =
      this.justPressedKeys.has('Space') ||
      this.justPressedKeys.has('ArrowUp');

    if (jumpPressed) {
      if (down && p.onGround) {
        // Drop through one-way platform
        p.dropThroughTimer = 0.24;
        p.onGround = false;
        p.y += 4;
      } else {
        this.jumpBufferTimer = 0.11;
      }
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (p.dashingTimer <= 0) {
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      const speedMult = p.windBuffTimer > 0 ? 1.35 : 1;
      if (moveDir !== 0) {
        this.tutorialFlags.moved = true;
        p.facing = moveDir as 1 | -1;
        p.vx = moveDir * MOVE_SPEED * speedMult;
      } else {
        p.vx *= Math.pow(0.001, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      }

      // Jump / Coyote / Double Jump
      if (this.jumpBufferTimer > 0) {
        if (p.onGround || this.coyoteTimer > 0) {
          p.vy = -JUMP_SPEED;
          p.onGround = false;
          p.jumpsLeft = 1;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          p.scaleX = 0.84;
          p.scaleY = 1.18;
          soundFX.playJump();
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#99f6e4', 6, 90);
        } else if (p.jumpsLeft > 0) {
          p.vy = -DOUBLE_JUMP_SPEED;
          p.jumpsLeft -= 1;
          this.jumpBufferTimer = 0;
          p.scaleX = 0.85;
          p.scaleY = 1.16;
          soundFX.playJump();
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#67e8f9', 9, 130);
        }
      }
    }

    if (this.justPressedKeys.has('KeyQ')) {
      this.tryCastQ();
    }
    if (this.justPressedKeys.has('KeyW')) {
      this.tryCastW();
    }
    if (this.justPressedKeys.has('KeyE')) {
      this.tryCastE();
    }
    if (this.justPressedKeys.has('KeyR')) {
      this.tryCastR();
    }
    if (this.justPressedKeys.has('Digit1')) {
      this.useHpPotion();
    }
    if (this.justPressedKeys.has('Digit2')) {
      this.useMpPotion();
    }
    if (this.justPressedKeys.has('Digit3')) {
      this.useWindElixir();
    }
    if (this.justPressedKeys.has('KeyF') || this.justPressedKeys.has('Enter')) {
      this.tryInteract();
    }
  }

  private tryCastQ(): void {
    const p = this.player;
    const noCd = this.isDevMode && this.devNoCooldown;
    if ((!noCd && p.cdQ > 0) || p.ultTimer > 0) return;

    p.cdQ = noCd ? 0 : p.maxCdQ;
    p.attackAnimTimer = 0.30;

    const baseDmg = this.getBaseAttackDamage();

    // If Q is cast during E dash -> EQ Circular Wind Slash!
    if (p.dashingTimer > 0) {
      const isTornadoSpin = p.qStacks >= 2;
      p.attackAnimTimer = 0.36;
      p.attackAnimKind = 'eq';
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h * 0.5;
      const radius = 128;

      this.slashArcs.push({
        x: cx,
        y: cy,
        facing: p.facing,
        angle: 0,
        radius,
        life: 0.24,
        maxLife: 0.24,
        color: isTornadoSpin ? '#5eead4' : '#38bdf8',
        kind: 'q_spin',
      });

      soundFX.playSlash(isTornadoSpin);
      let hitAny = false;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const ex = e.x + e.w / 2;
        const ey = e.y + e.h / 2;
        if (Math.hypot(ex - cx, ey - cy) <= radius + e.w * 0.4) {
          hitAny = true;
          this.damageEnemy(
            e,
            baseDmg * (isTornadoSpin ? 1.55 : 1.2),
            true,
            isTornadoSpin,
            isTornadoSpin ? 'EQ3 Lốc' : 'EQ Xoáy'
          );
          if (isTornadoSpin) {
            this.knockupEnemy(e);
          }
        }
      }
      if (isTornadoSpin) {
        p.qStacks = 0;
        p.qStackTimer = 0;
        soundFX.playTornado();
      } else if (hitAny) {
        p.qStacks = Math.min(2, p.qStacks + 1);
        p.qStackTimer = 8.0;
      }
      return;
    }

    // 3rd Q: Unleash Tornado!
    if (p.qStacks >= 2) {
      this.tutorialFlags.qTornado = true;
      p.qStacks = 0;
      p.qStackTimer = 0;
      p.attackAnimKind = 'q3';
      soundFX.playTornado();
      this.addShake(4.5, 0.16);

      this.tornadoes.push({
        x: p.x + p.w / 2 + p.facing * 26,
        y: p.y + p.h * 0.48,
        vx: p.facing * 640,
        radius: 52,
        life: 1.35,
        damage: baseDmg * 1.45,
        hitIds: new Set<number>(),
        rotation: 0,
      });
      return;
    }

    // Standard Q1 / Q2 Directional Steel Tempest thrust
    p.attackAnimKind = p.qStacks === 0 ? 'q1' : 'q2';
    const reach = 128;
    const hitX = p.facing === 1 ? p.x + p.w * 0.5 : p.x + p.w * 0.5 - reach;
    const hitY = p.y + 8;
    const hitH = p.h - 10;

    this.slashArcs.push({
      x: p.x + p.w / 2 + p.facing * 18,
      y: p.y + p.h * 0.5,
      facing: p.facing,
      angle: 0,
      radius: 105,
      life: 0.16,
      maxLife: 0.16,
      color: p.qStacks === 1 ? '#5eead4' : '#e0f2fe',
      kind: 'q_thrust',
    });

    soundFX.playSlash(false);
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (
        e.x < hitX + reach &&
        e.x + e.w > hitX &&
        e.y < hitY + hitH &&
        e.y + e.h > hitY
      ) {
        hitAny = true;
        this.damageEnemy(e, baseDmg, false, false, p.qStacks === 0 ? 'Q1' : 'Q2');
      }
    }

    if (hitAny) {
      p.qStacks = Math.min(2, p.qStacks + 1);
      p.qStackTimer = 8.0;
    }
  }

  private tryCastW(): void {
    const p = this.player;
    const noCd = this.isDevMode && this.devNoCooldown;
    const manaCost = noCd ? 0 : 22;
    if ((!noCd && p.cdW > 0) || p.mp < manaCost || p.ultTimer > 0) {
      if (p.mp < manaCost && p.cdW <= 0) {
        this.spawnFloatingText(p.x + p.w / 2, p.y - 10, 'Thiếu Nội Lực!', '#38bdf8', 0.9);
      }
      return;
    }

    p.mp -= manaCost;
    p.cdW = noCd ? 0 : p.maxCdW;
    p.wAnimTimer = 0.28;
    this.tutorialFlags.windWall = true;
    soundFX.playWindWall();

    const wallW = 24;
    const wallH = 126;
    const wallX = p.facing === 1 ? p.x + p.w + 34 : p.x - 34 - wallW;
    const wallY = p.y + p.h - wallH + 6;

    this.windWalls.push({
      x: wallX,
      y: wallY,
      w: wallW,
      h: wallH,
      facing: p.facing,
      life: 3.8,
      maxLife: 3.8,
    });

    this.spawnBurst(wallX + wallW / 2, wallY + wallH / 2, '#5eead4', 16, 170);
  }

  private tryCastE(): void {
    const p = this.player;
    const noCd = this.isDevMode && this.devNoCooldown;
    if ((!noCd && p.cdE > 0) || p.dashingTimer > 0 || p.ultTimer > 0) return;

    p.maxCdE = SWEEPING_BLADE.missCooldown;
    p.cdE = noCd ? 0 : p.maxCdE;
    this.tutorialFlags.dash = true;
    p.dashingTimer = 0.24;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);
    p.dashVx = p.facing * 680;
    p.vy = Math.min(p.vy, 0);
    p.attackAnimTimer = 0;
    p.attackAnimKind = 'e';
    p.scaleX = 1.12;
    p.scaleY = 0.92;

    soundFX.playDash();
    this.spawnBurst(p.x + p.w / 2, p.y + p.h * 0.5, '#38bdf8', 10, 150);
  }

  private canCastR(): boolean {
    const p = this.player;
    const noCooldown = this.isDevMode && this.devNoCooldown;
    return this.gameState === 'PLAYING' && p.hp > 0 && p.ultTimer <= 0 &&
      (noCooldown || (p.cdR <= 0 && p.mp >= LAST_BREATH_MANA_COST));
  }

  private isAirborneRTarget(enemy: EnemyEntity): boolean {
    const p = this.player;
    const airborne = enemy.airborneTimer > 0 || !enemy.onGround || ENEMY_TEMPLATES[enemy.kind].hovers === true;
    return !enemy.dead && airborne && Math.hypot(
      enemy.x + enemy.w / 2 - (p.x + p.w / 2),
      enemy.y + enemy.h / 2 - (p.y + p.h / 2)
    ) <= LAST_BREATH_AIRBORNE_RANGE;
  }

  private tryCastR(): void {
    const p = this.player;
    const noCd = this.isDevMode && this.devNoCooldown;
    const manaCost = noCd ? 0 : LAST_BREATH_MANA_COST;
    if (!this.canCastR()) {
      if (p.mp < manaCost && p.cdR <= 0) {
        this.spawnFloatingText(p.x + p.w / 2, p.y - 10, 'Thiếu Nội Lực!', '#38bdf8', 0.9);
      }
      return;
    }

    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    const targets = this.enemies.filter((enemy) => this.isAirborneRTarget(enemy));
    if (targets.length === 0) {
      this.spawnFloatingText(px, p.y - 12, 'Chưa có mục tiêu dùng R!', '#94a3b8', 0.88);
      return;
    }

    p.mp -= manaCost;
    p.cdR = noCd ? 0 : p.maxCdR;
    this.tutorialFlags.ult = true;
    p.ultTimer = 0.96;
    p.ultSlashStep = 0;
    p.ultTargets = targets;
    p.invulnTimer = 1.15;
    p.armorPenTimer = 6.0;

    const anchor = targets[0];
    const anchorCx = anchor.x + anchor.w / 2;
    if (Math.abs(anchorCx - px) > 6) {
      p.facing = anchorCx >= px ? 1 : -1;
    }

    const region = REGIONS[this.save.currentRegion];
    let supportY = anchor.y + anchor.h;
    let bestDelta = Infinity;
    for (const plat of region.platforms) {
      if (anchorCx >= plat.x && anchorCx <= plat.x + plat.w && plat.y >= anchor.y + anchor.h - 12) {
        const delta = plat.y - (anchor.y + anchor.h);
        if (delta < bestDelta) {
          bestDelta = delta;
          supportY = plat.y;
        }
      }
    }

    p.ultStartX = p.x;
    p.ultStartY = p.y;
    p.ultGroundY = Math.max(80, supportY - p.h);
    p.ultAirX = Math.max(12, Math.min(region.width - p.w - 12, anchorCx - p.w / 2 - p.facing * 22));
    p.ultAirY = Math.max(70, Math.min(p.ultGroundY - 64, anchor.y - 26));
    p.vx = 0;
    p.vy = 0;

    for (const target of targets) {
      target.suspendedTimer = 0.85;
      target.airborneTimer = Math.max(target.airborneTimer, 0.85);
      target.vy = 0;
    }

    soundFX.playLastBreath();
    this.hitstopTimer = 0.055;
    this.addShake(9, 0.45);
    this.spawnFloatingText(anchorCx, anchor.y - 22, 'TRĂN TRỐI!', '#5eead4', 1.25);
  }

  private updateUltSequence(dt: number): void {
    const p = this.player;
    if (p.ultTimer <= 0) return;

    p.ultTimer = Math.max(0, p.ultTimer - dt);
    p.vx = 0;
    p.vy = 0;

    const elapsed = 0.96 - p.ultTimer;
    const baseDmg = this.getBaseAttackDamage();

    // Smoothly drive Yasuo through Startup Leap -> Aerial Flurry -> Ground Slam Finisher
    if (elapsed < 0.11) {
      p.x = p.ultStartX;
      p.y = p.ultStartY;
    } else if (elapsed < 0.22) {
      const t = (elapsed - 0.11) / 0.11;
      const ease = 1 - Math.pow(1 - t, 2);
      p.x = p.ultStartX + (p.ultAirX - p.ultStartX) * ease;
      p.y = p.ultStartY + (p.ultAirY - p.ultStartY) * ease;
    } else if (elapsed < 0.70) {
      p.x = p.ultAirX;
      p.y = p.ultAirY;
      if (Math.random() < 0.35) {
        const frame = selectYasuoAnimFrame(p, this.time);
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.55,
          anim: frame.anim,
          frameIndex: frame.frameIndex,
        });
      }
    } else if (elapsed < 0.83) {
      const t = (elapsed - 0.70) / 0.13;
      const ease = t * t;
      p.x = p.ultAirX;
      p.y = p.ultAirY + (p.ultGroundY - p.ultAirY) * ease;
    } else {
      p.x = p.ultAirX;
      p.y = p.ultGroundY;
    }

    const triggerSlash = (step: number, dmgMult: number, angle: number) => {
      p.ultSlashStep = step;
      for (const target of p.ultTargets) {
        if (target.dead) continue;
        const cx = target.x + target.w / 2;
        const cy = target.y + target.h / 2;
        this.slashArcs.push({
          x: cx,
          y: cy,
          facing: 1,
          angle,
          radius: 78,
          life: 0.2,
          maxLife: 0.2,
          color: step === 4 ? '#fbbf24' : '#5eead4',
          kind: 'r_slash',
        });
        this.damageEnemy(target, baseDmg * dmgMult, true, step === 4, `R Đòn ${step}`);
        if (step === 4) {
          target.suspendedTimer = 0;
          target.vy = 520;
        }
      }
      if (step === 4) {
        this.hitstopTimer = 0.06;
        this.addShake(11, 0.28);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#5eead4', 26, 290);
      }
    };

    if (p.ultSlashStep === 0 && elapsed >= 0.24) triggerSlash(1, 0.55, -0.55);
    if (p.ultSlashStep === 1 && elapsed >= 0.42) triggerSlash(2, 0.55, 0.65);
    if (p.ultSlashStep === 2 && elapsed >= 0.65) triggerSlash(3, 0.65, -0.1);
    if (p.ultSlashStep === 3 && elapsed >= 0.82) triggerSlash(4, 1.15, 1.57);
  }

  private useHpPotion(): void {
    const p = this.player;
    if (this.save.hpPotions <= 0 || p.hp >= p.maxHp) return;
    this.save.hpPotions -= 1;
    const heal = Math.round(p.maxHp * 0.45);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    soundFX.playPotion();
    this.spawnFloatingText(p.x + p.w / 2, p.y - 12, `+${heal} HP`, '#4ade80', 1.05);
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#4ade80', 12, 120);
    this.persistSave();
    this.emitHud();
  }

  private useMpPotion(): void {
    const p = this.player;
    if (this.save.mpPotions <= 0 || p.mp >= p.maxMp) return;
    this.save.mpPotions -= 1;
    const restore = Math.round(p.maxMp * 0.55);
    p.mp = Math.min(p.maxMp, p.mp + restore);
    soundFX.playPotion();
    this.spawnFloatingText(p.x + p.w / 2, p.y - 12, `+${restore} Nội Lực`, '#38bdf8', 1.05);
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#38bdf8', 12, 120);
    this.persistSave();
    this.emitHud();
  }

  private useWindElixir(): void {
    const p = this.player;
    if (this.save.windElixirs <= 0) return;
    this.save.windElixirs -= 1;
    p.windBuffTimer = 8.0;
    p.passiveCd = 0;
    p.cdQ = 0;
    p.cdE = 0;
    soundFX.playWindWall();
    this.spawnFloatingText(p.x + p.w / 2, p.y - 16, 'CUỒNG PHONG! +25% Công · +35% Tốc', '#5eead4', 1.05);
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#5eead4', 18, 170);
    this.persistSave();
    this.emitHud();
  }

  private tryInteract(): void {
    const region = REGIONS[this.save.currentRegion];
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h;

    for (const npc of region.npcs) {
      if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
        soundFX.playUiClick();
        this.callbacks.onOpenNpc(npc.id);
        return;
      }
    }

    for (const portal of region.portals) {
      if (Math.hypot(portal.x - px, portal.y - py) <= 95) {
        if (portal.requiredQuestIndex !== undefined && this.save.questIndex < portal.requiredQuestIndex) {
          this.showBanner(`Cần hoàn thành nhiệm vụ trước để vào ${portal.label}`);
          return;
        }
        soundFX.playPortal();
        this.loadRegion(portal.targetRegion, { x: portal.targetX, y: portal.targetY });
        this.showBanner(REGIONS[portal.targetRegion].name);
        return;
      }
    }
  }

  private updatePlayerPhysics(dt: number): void {
    const p = this.player;
    const region = REGIONS[this.save.currentRegion];

    if (p.ultTimer > 0) return;

    const dashDt = Math.min(dt, p.dashingTimer);
    if (dashDt > 0) {
      p.dashingTimer = Math.max(0, p.dashingTimer - dt);
      p.vx = p.dashVx;
      p.vy = 0;

      if (Math.random() < 0.7) {
        const frame = selectYasuoAnimFrame(p, this.time);
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.7,
          anim: frame.anim,
          frameIndex: frame.frameIndex,
        });
      }
    } else {
      p.vy = Math.min(980, p.vy + GRAVITY * dt);
    }

    const prevX = p.x;
    p.x = Math.max(12, Math.min(region.width - p.w - 12, p.x + p.vx * (dashDt || dt)));

    if (dashDt > 0) {
      const sweptLeft = Math.min(prevX, p.x);
      const sweptRight = Math.max(prevX, p.x) + p.w;
      const baseDmg = this.getBaseAttackDamage();
      for (const e of this.enemies) {
        if (e.dead || e.markedByETimer > 0) continue;
        if (
          sweptLeft < e.x + e.w &&
          sweptRight > e.x &&
          p.y < e.y + e.h &&
          p.y + p.h > e.y
        ) {
          e.markedByETimer = SWEEPING_BLADE.markDuration;
          // Reduce the cooldown from the original cast without restarting it on each hit.
          p.cdE = Math.max(0, p.cdE - (p.maxCdE - SWEEPING_BLADE.hitCooldown));
          p.maxCdE = SWEEPING_BLADE.hitCooldown;
          this.damageEnemy(e, baseDmg * 0.9, false, false, 'E Lướt');
          this.slashArcs.push({
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            facing: p.facing,
            angle: 0,
            radius: 52,
            life: 0.16,
            maxLife: 0.16,
            color: '#38bdf8',
            kind: 'e_dash',
          });
        }
      }
    }

    // Vertical move & platform collisions
    const prevFootY = p.y + p.h;
    p.y += p.vy * dt;
    const newFootY = p.y + p.h;

    const wasOnGround = p.onGround;
    p.onGround = false;

    for (const plat of region.platforms) {
      if (p.x + p.w <= plat.x + 4 || p.x >= plat.x + plat.w - 4) continue;
      if (plat.oneWay && p.dropThroughTimer > 0) continue;

      if (p.vy >= 0 && prevFootY <= plat.y + 10 && newFootY >= plat.y) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumpsLeft = 2;
        if (!wasOnGround) {
          p.scaleX = 1.15;
          p.scaleY = 0.86;
        }
        break;
      }
    }

    if (p.onGround) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Update trailing scarf physics
    const anchorX = p.x + p.w / 2 - p.facing * 8;
    const anchorY = p.y + 19;
    if (p.scarfPoints.length > 0) {
      p.scarfPoints[0].x = anchorX;
      p.scarfPoints[0].y = anchorY;
      for (let i = 1; i < p.scarfPoints.length; i++) {
        const prev = p.scarfPoints[i - 1];
        const curr = p.scarfPoints[i];
        curr.x += (-p.facing * 42 + Math.sin(this.time * 9 + i) * 18) * dt;
        curr.y += (Math.cos(this.time * 7 + i) * 14 + 12) * dt;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 1;
        const maxSeg = 9;
        if (dist > maxSeg) {
          curr.x = prev.x + (dx / dist) * maxSeg;
          curr.y = prev.y + (dy / dist) * maxSeg;
        }
      }
    }

    // Decay afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.8;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }
  }

  private knockupEnemy(e: EnemyEntity): void {
    if (e.dead) return;

    e.airborneTimer = Math.max(e.airborneTimer, Q3_STUN_DURATION);
    e.vx = 0;
    e.vy = -Q3_KNOCKUP_SPEED;
    e.onGround = false;
    e.aiState = 'patrol';
    e.aiTimer = 0;

    if (e.isDummy) {
      e.hitFlashTimer = 0.16;
      this.spawnFloatingText(e.x + e.w / 2, e.y - 12, 'HẤT TUNG!', '#5eead4', 1.0);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDamage: number,
    forceCrit: boolean,
    heavyImpact: boolean,
    skillLabel = 'Đánh'
  ): void {
    const critChance = this.player.armorPenTimer > 0 ? 0.5 : 0.25;
    const isCrit = forceCrit || Math.random() < critChance;
    const dmg = Math.round(rawDamage * (isCrit ? 1.55 : 1) * (this.player.armorPenTimer > 0 ? 1.2 : 1));

    if (this.isDevMode) {
      this.devLastDamageDealt = dmg;
      this.devTotalDamageDealt += dmg;
      this.pushDevLog({
        sourceName: `Yasuo (${skillLabel})`,
        targetName: e.name,
        hitType: 'skill',
        rawDamage: Math.round(rawDamage),
        finalDamage: dmg,
        note: isCrit ? 'Chí mạng' : 'Thường',
      });
    }

    e.hitFlashTimer = 0.12;
    soundFX.playHit(heavyImpact || isCrit);

    this.spawnFloatingText(
      e.x + e.w / 2 + (Math.random() - 0.5) * 20,
      e.y - 6,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fbbf24' : '#f8fafc',
      isCrit ? 1.2 : 0.95
    );
    this.spawnBurst(e.x + e.w / 2, e.y + e.h * 0.45, isCrit ? '#5eead4' : '#e2e8f0', isCrit ? 10 : 6, 150);

    if (e.isDummy) {
      // Training dummy absorbs combos gracefully without dying
      e.hp = e.maxHp;
      return;
    }

    e.hp -= dmg;
    if (heavyImpact) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.addShake(5.5, 0.15);
    }

    if (e.hp <= 0) {
      this.handleEnemyDeath(e);
    }
  }

  private handleEnemyDeath(e: EnemyEntity): void {
    e.dead = true;

    if (this.isDevMode) {
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? '#fbbf24' : '#5eead4', e.isBoss ? 24 : 12, 210);
      this.emitHud();
      return;
    }

    const region = REGIONS[this.save.currentRegion];
    const spawnDef = region.spawns[e.spawnIndex];
    if (spawnDef) {
      this.respawnTimers.push({ spawnIndex: e.spawnIndex, timer: spawnDef.respawnSec });
    }

    this.save.totalKills += 1;
    this.grantExp(e.expReward);

    // Spawn Gold & Orbs
    const coinCount = e.isBoss ? 8 : 3;
    const goldPerCoin = Math.max(1, Math.round(e.goldReward / coinCount));
    for (let i = 0; i < coinCount; i++) {
      this.drops.push({
        x: e.x + e.w / 2,
        y: e.y + e.h * 0.5,
        vx: (Math.random() - 0.5) * 210,
        vy: -220 - Math.random() * 140,
        kind: 'gold',
        amount: goldPerCoin,
        life: 16,
      });
    }

    if (Math.random() < 0.42 || e.isBoss) {
      this.drops.push({
        x: e.x + e.w / 2,
        y: e.y + e.h * 0.5,
        vx: (Math.random() - 0.5) * 140,
        vy: -260,
        kind: Math.random() < 0.55 ? 'hp_orb' : 'mp_orb',
        amount: e.isBoss ? 65 : 28,
        life: 16,
      });
    }

    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? '#fbbf24' : '#5eead4', e.isBoss ? 32 : 14, 240);

    // Track Boss Defeat & Quest Progress
    if (e.isBoss) {
      this.hitstopTimer = 0.07;
      this.addShake(12, 0.35);
      if (!this.save.bossesDefeated.includes(e.kind)) {
        this.save.bossesDefeated.push(e.kind);
      }
      this.showBanner(`Đã hạ gục ${e.name}!`);
    }

    const activeQuest = QUESTS[this.save.questIndex];
    const matchesPrologue =
      this.save.questIndex === 0 &&
      (e.kind === 'wasteland_stalker' || e.kind === 'wasteland_scout');
    if (activeQuest && (activeQuest.targetEnemyKind === e.kind || matchesPrologue)) {
      this.save.questKills += 1;
      if (this.save.questKills >= activeQuest.targetCount) {
        this.completeCurrentQuest();
      }
    }

    this.persistSave();
    this.emitHud();
  }

  private completeCurrentQuest(): void {
    const q = QUESTS[this.save.questIndex];
    if (!q) return;

    this.save.gold += q.rewardGold;
    this.grantExp(q.rewardExp);

    if (q.unlocksRegion && !this.save.unlockedRegions.includes(q.unlocksRegion)) {
      this.save.unlockedRegions.push(q.unlocksRegion);
    }
    if (q.id === 'q_tutorial_wasteland' && !this.save.unlockedRegions.includes('ionia_forest')) {
      this.save.unlockedRegions.push('ionia_forest');
    }

    this.save.questIndex += 1;
    this.save.questKills = 0;
    soundFX.playLevelUp();

    if (q.id === 'q_tutorial_wasteland') {
      this.showBanner('Đã quét sạch kẻ truy sát! Hãy vào Cổng Gió phía đông tới Làng Cổ Ionia');
    } else {
      const unlockedMsg = q.unlocksRegion ? ` · Mở khóa ${REGIONS[q.unlocksRegion].name}!` : '';
      this.showBanner(`Hoàn thành: ${q.title} (+${q.rewardGold} Vàng)${unlockedMsg}`);
    }

    if (this.save.questIndex >= QUESTS.length && !this.victoryShownOnce) {
      this.victoryShownOnce = true;
      this.persistSave();
      this.setGameState('VICTORY');
      return;
    }

    this.persistSave();
  }

  private grantExp(amount: number): void {
    if (amount <= 0) return;
    this.save.exp += amount;
    this.spawnFloatingText(this.player.x + this.player.w / 2, this.player.y - 24, `+${amount} EXP`, '#c084fc', 0.9);

    while (this.save.exp >= this.save.expToNext) {
      this.save.exp -= this.save.expToNext;
      this.save.level += 1;
      this.save.expToNext = Math.round(this.save.expToNext * 1.38 + 40);
      this.recalcPlayerStats(true);
      soundFX.playLevelUp();
      this.spawnFloatingText(this.player.x + this.player.w / 2, this.player.y - 42, `LÊN CẤP ${this.save.level}!`, '#fde047', 1.35);
      this.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, '#fde047', 24, 220);
    }
  }

  private updateEnemies(dt: number): void {
    const region = REGIONS[this.save.currentRegion];
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    for (const e of this.enemies) {
      if (e.dead) continue;
      const tmpl = ENEMY_TEMPLATES[e.kind];

      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.airborneTimer = Math.max(0, e.airborneTimer - dt);

      if (e.suspendedTimer > 0) {
        e.suspendedTimer -= dt;
        e.vx = 0;
        e.vy = 0;
        continue;
      }

      // Gravity & Platform landing
      e.vy = Math.min(920, e.vy + GRAVITY * dt);

      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const distToPlayer = Math.hypot(px - ex, py - ey);

      if (!e.isDummy && e.airborneTimer <= 0) {
        if (e.aiState === 'windup') {
          e.vx = 0;
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            this.executeEnemyAttack(e);
            e.aiState = 'recover';
            e.aiTimer = 0.42;
            e.attackCooldown = e.isBoss ? 1.45 : 1.85;
          }
        } else if (e.aiState === 'recover') {
          e.vx *= 0.85;
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiState = 'patrol';
          }
        } else if (this.isDevMode && !this.devEnemyAiActive) {
          // Dev Mode stand-by: unit holds position facing Yasuo until manually triggered or AI toggled on
          e.facing = px >= ex ? 1 : -1;
          e.vx = 0;
        } else if (distToPlayer <= 480) {
          // Chase & engage
          e.facing = px >= ex ? 1 : -1;
          if (distToPlayer <= tmpl.attackRange && e.attackCooldown <= 0) {
            e.aiState = 'windup';
            e.aiTimer = e.telegraphDuration;
            e.vx = 0;
          } else if (distToPlayer > tmpl.attackRange * 0.72) {
            e.vx = e.facing * tmpl.speed;
          } else {
            e.vx = 0;
          }
        } else {
          // Patrol
          if (e.vx === 0) e.vx = (e.facing || 1) * tmpl.speed * 0.55;
          if (e.x + e.w / 2 <= e.patrolMinX) {
            e.facing = 1;
            e.vx = tmpl.speed * 0.55;
          } else if (e.x + e.w / 2 >= e.patrolMaxX) {
            e.facing = -1;
            e.vx = -tmpl.speed * 0.55;
          }
        }
      } else if (e.airborneTimer > 0) {
        e.vx *= 0.94;
      }

      e.x += e.vx * dt;
      e.x = Math.max(20, Math.min(region.width - e.w - 20, e.x));

      const prevFootY = e.y + e.h;
      e.y += e.vy * dt;
      const newFootY = e.y + e.h;
      e.onGround = false;

      for (const plat of region.platforms) {
        if (e.x + e.w <= plat.x + 4 || e.x >= plat.x + plat.w - 4) continue;
        if (e.vy >= 0 && prevFootY <= plat.y + 10 && newFootY >= plat.y) {
          e.y = plat.y - e.h;
          e.vy = 0;
          e.onGround = true;
          break;
        }
      }
    }
  }

  private executeEnemyAttack(e: EnemyEntity): void {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;

    if (e.attackType === 'ranged' || e.attackType === 'summon') {
      const count = e.isBoss ? 3 : 1;
      const isSkillProj = e.isBoss || e.kind === 'noxus_cannoneer' || e.kind === 'sun_mage';
      for (let i = 0; i < count; i++) {
        const angleBase = Math.atan2(py - ey, px - ex);
        const angle = angleBase + (i - (count - 1) / 2) * 0.22;
        const speed = e.kind === 'noxus_cannoneer' ? 390 : 440;
        const style = e.kind === 'shadow_archer'
          ? 'arrow'
          : e.kind === 'noxus_cannoneer'
          ? 'cannon'
          : e.kind === 'sun_mage' || e.kind === 'boss_azir'
          ? 'sunbolt'
          : 'orb';

        this.projectiles.push({
          x: ex + e.facing * 20,
          y: ey - 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: style === 'cannon' ? 9 : 7,
          damage: e.atk,
          color: ENEMY_TEMPLATES[e.kind].accentColor,
          glowColor: ENEMY_TEMPLATES[e.kind].accentColor,
          fromPlayer: false,
          life: 2.6,
          style,
          isSkill: isSkillProj,
          sourceName: e.name,
        });
      }
      return;
    }

    if (e.attackType === 'leap') {
      e.vy = -340;
      e.vx = e.facing * 320;
      // Also fire a shockwave orb if Boss Azakana
      if (e.kind === 'boss_azakana') {
        this.projectiles.push({
          x: ex + e.facing * 24,
          y: ey,
          vx: e.facing * 420,
          vy: 0,
          radius: 9,
          damage: e.atk * 0.85,
          color: '#fb7185',
          glowColor: '#be123c',
          fromPlayer: false,
          life: 2.0,
          style: 'orb',
          isSkill: true,
          sourceName: e.name,
        });
      }
    }

    // Melee strike check
    const hitDist = e.isBoss ? 125 : 88;
    if (Math.hypot(px - ex, py - ey) <= hitDist) {
      const hitKind: 'basic' | 'skill' = e.isBoss || e.attackType === 'leap' ? 'skill' : 'basic';
      this.damagePlayer(e.atk, hitKind, e.name);
    }
  }

  private damagePlayer(rawAtk: number, hitType: 'basic' | 'skill' = 'basic', sourceName = 'Kẻ địch'): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.gameState !== 'PLAYING') return;

    const mitigated = Math.max(4, Math.round(rawAtk - this.getDefense() * 0.55));
    let remaining = mitigated;
    let note = 'Trúng trực tiếp';

    // Way of the Wanderer passive (18s CD):
    // Blocks 1 enemy basic attack completely, or reduces enemy skill damage slightly (-22%).
    if (p.passiveCd <= 0) {
      p.passiveCd = p.passiveMaxCd;
      if (hitType === 'basic') {
        remaining = 0;
        note = 'Nội tại chặn 100%';
        p.invulnTimer = 0.25;
        soundFX.playBlockProjectile();
        this.spawnFloatingText(p.x + p.w / 2, p.y - 16, 'CHẶN ĐÒN!', '#67e8f9', 0.95);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#67e8f9', 10, 140);
      } else {
        const reduced = Math.max(1, Math.round(remaining * 0.22));
        remaining = Math.max(1, remaining - reduced);
        note = `Nội tại giảm -${reduced}`;
        soundFX.playBlockProjectile();
        this.spawnFloatingText(p.x + p.w / 2, p.y - 26, `GIẢM -${reduced}`, '#67e8f9', 0.85);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#67e8f9', 7, 110);
      }
    }

    if (this.isDevMode) {
      this.devLastDamageTaken = remaining;
      this.devTotalDamageTaken += remaining;
      this.pushDevLog({
        sourceName,
        targetName: 'Yasuo',
        hitType,
        rawDamage: Math.round(rawAtk),
        finalDamage: remaining,
        note: `${note} (Sau giáp: ${mitigated})`,
      });
    }

    if (remaining > 0) {
      p.hp -= remaining;
      p.hitFlashTimer = 0.16;
      p.invulnTimer = 0.55;
      soundFX.playHurt();
      this.addShake(6, 0.18);
      this.spawnFloatingText(p.x + p.w / 2, p.y - 10, `-${remaining}`, '#f87171', 1.05);
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ef4444', 8, 130);
    }

    if (this.isDevMode && this.devGodMode && p.hp <= 0) {
      p.hp = 1;
      this.emitHud();
      return;
    }

    if (p.hp <= 0) {
      p.hp = 0;
      p.defeatTimer = 0;
      p.dashingTimer = 0;
      p.ultTimer = 0;
      p.hitFlashTimer = 0;
      this.emitHud();
    }
  }

  private updateRespawns(dt: number): void {
    const region = REGIONS[this.save.currentRegion];
    for (let i = this.respawnTimers.length - 1; i >= 0; i--) {
      this.respawnTimers[i].timer -= dt;
      if (this.respawnTimers[i].timer <= 0) {
        const idx = this.respawnTimers[i].spawnIndex;
        const sp = region.spawns[idx];
        if (sp) {
          this.spawnEnemyFromTemplate(idx, sp.kind, sp.x, sp.y, sp.patrolMinX, sp.patrolMaxX);
        }
        this.respawnTimers.splice(i, 1);
      }
    }
  }

  private updateTornadoes(dt: number): void {
    for (let i = this.tornadoes.length - 1; i >= 0; i--) {
      const tor = this.tornadoes[i];
      tor.life -= dt;
      tor.x += tor.vx * dt;
      tor.rotation += dt * 14;

      for (const e of this.enemies) {
        if (e.dead || tor.hitIds.has(e.uid)) continue;
        const ex = e.x + e.w / 2;
        const ey = e.y + e.h / 2;
        if (Math.abs(ex - tor.x) <= tor.radius + e.w * 0.45 && Math.abs(ey - tor.y) <= 75) {
          tor.hitIds.add(e.uid);
          this.damageEnemy(e, tor.damage, true, true, 'Q3 Lốc');
          this.knockupEnemy(e);
        }
      }

      if (tor.life <= 0) {
        this.tornadoes.splice(i, 1);
      }
    }
  }

  private updateWindWalls(dt: number): void {
    for (let i = this.windWalls.length - 1; i >= 0; i--) {
      this.windWalls[i].life -= dt;
      if (this.windWalls[i].life <= 0) {
        this.windWalls.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      let removed = proj.life <= 0;

      // Wind Wall blocks enemy projectiles!
      if (!removed && !proj.fromPlayer) {
        for (const wall of this.windWalls) {
          if (
            proj.x + proj.radius >= wall.x &&
            proj.x - proj.radius <= wall.x + wall.w &&
            proj.y + proj.radius >= wall.y &&
            proj.y - proj.radius <= wall.y + wall.h
          ) {
            removed = true;
            soundFX.playBlockProjectile();
            this.spawnBurst(proj.x, proj.y, '#5eead4', 10, 140);
            this.spawnFloatingText(proj.x, proj.y - 10, 'CHẶN!', '#5eead4', 0.85);
            if (this.isDevMode) {
              this.pushDevLog({
                sourceName: proj.sourceName || 'Đạn kẻ địch',
                targetName: 'Tường Gió (W)',
                hitType: proj.isSkill ? 'skill' : 'basic',
                rawDamage: Math.round(proj.damage),
                finalDamage: 0,
                note: 'Chặn bởi Tường Gió (W)',
              });
            }
            break;
          }
        }
      }

      // Hit Yasuo
      if (!removed && !proj.fromPlayer) {
        if (
          proj.x + proj.radius >= p.x &&
          proj.x - proj.radius <= p.x + p.w &&
          proj.y + proj.radius >= p.y &&
          proj.y - proj.radius <= p.y + p.h
        ) {
          removed = true;
          this.damagePlayer(proj.damage, proj.isSkill ? 'skill' : 'basic', proj.sourceName || 'Đạn kẻ địch');
        }
      }

      if (removed) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateDrops(dt: number): void {
    const region = REGIONS[this.save.currentRegion];
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      d.vy = Math.min(720, d.vy + GRAVITY * 0.7 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.96;

      if (d.y >= region.groundY - 10) {
        d.y = region.groundY - 10;
        d.vy = 0;
        d.vx = 0;
      }

      // Magnetic pickup near Yasuo
      const dist = Math.hypot(px - d.x, py - d.y);
      if (dist < 145) {
        d.x += ((px - d.x) / Math.max(1, dist)) * 420 * dt;
        d.y += ((py - d.y) / Math.max(1, dist)) * 420 * dt;
      }

      if (dist < 28) {
        if (d.kind === 'gold') {
          this.save.gold += d.amount;
          soundFX.playCoin();
          this.spawnFloatingText(d.x, d.y - 10, `+${d.amount} Vàng`, '#fbbf24', 0.85);
        } else if (d.kind === 'hp_orb') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + d.amount);
          soundFX.playPotion();
          this.spawnFloatingText(d.x, d.y - 10, `+${d.amount} HP`, '#4ade80', 0.85);
        } else {
          this.player.mp = Math.min(this.player.maxMp, this.player.mp + d.amount);
          soundFX.playPotion();
          this.spawnFloatingText(d.x, d.y - 10, `+${d.amount} MP`, '#38bdf8', 0.85);
        }
        this.persistSave();
        this.drops.splice(i, 1);
        continue;
      }

      if (d.life <= 0) {
        this.drops.splice(i, 1);
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number): void {
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    const region = REGIONS[this.save.currentRegion];

    const targetX = Math.max(0, Math.min(region.width - viewW, this.player.x + this.player.w / 2 - viewW * 0.45));
    const targetY = Math.max(0, Math.min(region.height - viewH, this.player.y + this.player.h / 2 - viewH * 0.58));

    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 8.5);
    this.cameraY += (targetY - this.cameraY) * Math.min(1, dt * 7.5);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
  }

  private addShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.65);
      const maxLife = 0.28 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 2.8,
        color,
        alpha: 0.9,
        life: maxLife,
        maxLife,
        gravity: 280,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -52,
      text,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private getNearbyInteraction(): { prompt: string | null; npcId: 'elder_souma' | 'merchant_kenji' | null } {
    const region = REGIONS[this.save.currentRegion];
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h;

    for (const npc of region.npcs) {
      if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
        return { prompt: `[F] Nói chuyện với ${npc.name}`, npcId: npc.id };
      }
    }

    for (const portal of region.portals) {
      if (Math.hypot(portal.x - px, portal.y - py) <= 95) {
        const locked = portal.requiredQuestIndex !== undefined && this.save.questIndex < portal.requiredQuestIndex;
        return {
          prompt: locked
            ? `Cổng ${portal.label} đang khóa (Hoàn thành nhiệm vụ trước)`
            : `[F] Vào cổng tới ${portal.label}`,
          npcId: null,
        };
      }
    }

    return { prompt: null, npcId: null };
  }

  private emitHud(): void {
    const region = REGIONS[this.save.currentRegion];
    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    const rReadyAirborne = this.canCastR() && this.enemies.some((enemy) => this.isAirborneRTarget(enemy));

    const activeBossEntity = this.enemies.find(
      (e) => !e.dead && e.isBoss && Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) <= 720
    );

    const nearby = this.getNearbyInteraction();

    this.callbacks.onHudUpdate({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      mp: Math.floor(p.mp),
      maxMp: p.maxMp,
      passiveCd: Number(p.passiveCd.toFixed(1)),
      passiveMaxCd: p.passiveMaxCd,
      level: this.save.level,
      exp: this.save.exp,
      expToNext: this.save.expToNext,
      gold: this.save.gold,
      hpPotions: this.save.hpPotions,
      mpPotions: this.save.mpPotions,
      windElixirs: this.save.windElixirs,
      windBuffTimer: p.windBuffTimer,
      weaponTier: this.save.weaponTier,
      armorTier: this.save.armorTier,
      qStacks: p.qStacks,
      qStackTimer: p.qStackTimer,
      cdQ: p.cdQ,
      maxCdQ: p.maxCdQ,
      cdW: p.cdW,
      maxCdW: p.maxCdW,
      cdE: p.cdE,
      maxCdE: p.maxCdE,
      cdR: p.cdR,
      maxCdR: p.maxCdR,
      rReadyAirborne,
      regionId: region.id,
      regionName: region.name,
      regionSubtitle: region.subtitle,
      questIndex: this.save.questIndex,
      questKills: this.save.questKills,
      unlockedRegions: [...this.save.unlockedRegions],
      totalKills: this.save.totalKills,
      bossesDefeated: [...this.save.bossesDefeated],
      nearbyPrompt: nearby.prompt,
      nearbyNpcId: nearby.npcId,
      activeBoss: activeBossEntity
        ? { name: activeBossEntity.name, hp: Math.max(0, activeBossEntity.hp), maxHp: activeBossEntity.maxHp }
        : null,
      bannerMessage: this.bannerMessage,
      tutorialFlags: { ...this.tutorialFlags },
      isDevMode: this.isDevMode,
      devSelectedUnit: this.devSelectedUnit,
      devTimeScale: this.devTimeScale,
      devGodMode: this.devGodMode,
      devNoCooldown: this.devNoCooldown,
      devEnemyAiActive: this.devEnemyAiActive,
      devYasuoAnimOverride: this.devYasuoAnimOverride,
      devActiveEnemiesCount: this.enemies.filter((e) => !e.dead).length,
      devLastDamageDealt: this.devLastDamageDealt,
      devTotalDamageDealt: this.devTotalDamageDealt,
      devLastDamageTaken: this.devLastDamageTaken,
      devTotalDamageTaken: this.devTotalDamageTaken,
      devDamageLogs: [...this.devDamageLogs],
    });
  }

  private render(): void {
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    const region = REGIONS[this.save.currentRegion];

    const shakeMag = this.shakeTimer > 0 ? this.shakeIntensity * (this.shakeTimer / 0.35) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const worldState: RenderWorldState = {
      time: this.time,
      region,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      player: {
        x: this.player.x,
        y: this.player.y,
        w: this.player.w,
        h: this.player.h,
        vx: this.player.vx,
        vy: this.player.vy,
        facing: this.player.facing,
        onGround: this.player.onGround,
        hp: this.player.hp,
        defeatTimer: this.player.defeatTimer,
        scaleX: this.player.scaleX,
        scaleY: this.player.scaleY,
        hitFlashTimer: this.player.hitFlashTimer,
        invulnTimer: this.player.invulnTimer,
        dashingTimer: this.player.dashingTimer,
        wAnimTimer: this.player.wAnimTimer,
        ultTimer: this.player.ultTimer,
        attackAnimTimer: this.player.attackAnimTimer,
        attackAnimKind: this.player.attackAnimKind,
        qStacks: this.player.qStacks,
        weaponTier: this.save.weaponTier,
        scarfPoints: this.player.scarfPoints,
        afterimages: this.player.afterimages,
        devYasuoAnimOverride: this.isDevMode ? this.devYasuoAnimOverride : 'auto',
      },
      enemies: this.enemies,
      rTargets: this.canCastR() ? this.enemies.filter((enemy) => this.isAirborneRTarget(enemy)) : [],
      projectiles: this.projectiles,
      tornadoes: this.tornadoes,
      windWalls: this.windWalls,
      slashArcs: this.slashArcs,
      drops: this.drops,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      questIndex: this.save.questIndex,
      ambientMotes: this.ambientMotes,
    };

    renderGameWorld(this.ctx, viewW, viewH, worldState);
  }
}

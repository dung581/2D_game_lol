import { canKeepShopOpen, guardedShopTrade, isShopModal, modalBlocksGameplay, nearbyShopModal } from './game/systems/liveShopModal';
import { isTitleStartShortcut } from './game/systems/titleStartShortcut';
import { GameLoadingScreen } from './components/GameLoadingScreen';
import { prepareEntryAssets, type EntryProgress } from './game/systems/entryPreparation';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { NpcDialogue as NpcDialogueComponent, NpcDialogueMode } from './components/NpcDialogue';
import type { GameHud as GameHudComponent } from './components/GameHud';
import type { ActiveModalType } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { soundFX } from './game/audio';
import type { YasuoGameEngine } from './game/engine';
import { loadAutoAttackOnFocus, loadMeleeTargeting, saveAutoAttackOnFocus, saveChannelVolume, saveGameVolume, saveMeleeTargeting, type AudioChannel } from './game/settings';
import { loadSaveData } from './game/save';
import { DevUnitKind, GameScreenState, HudSnapshot, NpcId, PlayerSaveData, RegionId } from './game/types';
import { CHAMPION_BASE_STATS, Q3_MIN_COOLDOWN, SWEEPING_BLADE } from './game/worldData';

const DevPanel = lazy(() => import('./components/DevPanel').then(mod => ({default: mod.DevPanel})));
const GameModals = lazy(() => import('./components/GameModals').then(mod => ({default: mod.GameModals})));

const DEFAULT_HUD: HudSnapshot = {
  hp: 180,
  maxHp: 180,
  passiveCd: 0,
  passiveMaxCd: 0,
  level: 1,
  attackDamage: CHAMPION_BASE_STATS.attack,
  omnivamp: 0,
  magicPower: CHAMPION_BASE_STATS.magicPower,
  armor: 20,
  magicResist: 20,
  attackSpeed: 1.11,
  moveSpeed: 320,
  exp: 0,
  expToNext: 100,
  gold: 120,
  hpPotions: 0,
  firstPotionGranted: false,
  hpPotionHealPercent: 8,
  hpPotionCooldown: 0,
  hpPotionRegenTimer: 0,
  hpPotionRegenMaxDuration: 0,
  maxPotionCooldown: 1,
  qStacks: 0,
  qStackTimer: 0,
  cdQ: 0,
  maxCdQ: Q3_MIN_COOLDOWN,
  cdW: 0,
  maxCdW: 8.5,
  cdE: 0,
  maxCdE: SWEEPING_BLADE.missCooldown,
  cdR: 0,
  maxCdR: 13.0,
  rReadyAirborne: false,
  regionId: 'wasteland_prologue',
  regionName: 'Đèo Gió Hoang Vắng',
  regionSubtitle: 'Khúc Mở Đầu · Luyện Kiếm',
  questIndex: 0,
  questKills: 0,
  unlockedRegions: ['wasteland_prologue'],
  totalKills: 0,
  bossesDefeated: [],
  nearbyPrompt: null,
  nearbyNpcId: null,
  activeBoss: null,
  bannerMessage: null,
  tutorialFlags: {
    moved: false,
    qTornado: false,
    windWall: false,
    dash: false,
    ult: false,
  },
  isDevMode: false,
  devDuel: false,
  duelPlayerExecuteReady: false,
  champion: 'yasuo',
  yoneShield: 0,
  yoneWShieldTimer: 0,
  yoneSpiritTimer: null,
  yoneRecallTimer: null,
  devSelectedUnit: 'wasteland_stalker',
  devTimeScale: 1,
  devGodMode: true,
  devNoCooldown: true,
  devEnemyAiActive: false,
  devAnimationOverride: 'auto',
  devActiveEnemiesCount: 0,
  devLastDamageDealt: 0,
  devTotalDamageDealt: 0,
  devLastDamageTaken: 0,
  devTotalDamageTaken: 0,
  devDamageLogs: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<YasuoGameEngine | null>(null);
  // Load the required gameplay HUD during entry, not while the title is idle.
  const gameplayUiRef = useRef<{ GameHud: typeof GameHudComponent; NpcDialogue: typeof NpcDialogueComponent } | null>(null);

  const [gameState, setGameState] = useState<GameScreenState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const introOpen = useRef(false);
  const advanceNpc = useRef<(() => void) | null>(null);
  const [introAnchor, setIntroAnchor] = useState<{ id: NpcId; name: string; line: string; mode: NpcDialogueMode } | null>(null);
  const closeIntro = useCallback(() => {
    introOpen.current = false;
    setIntroAnchor(null);
  }, []);
  const openNpcMenu = useCallback((mode: NpcDialogueMode) => {
    closeIntro();
    if (mode === 'intro') setActiveModal('NPC_MERCHANT');
  }, [closeIntro]);
  const claimIntroGift = useCallback(() => engineRef.current?.finishAreliaIntro() ?? false, []);
  const [meleeTargeting, setMeleeTargeting] = useState(loadMeleeTargeting);
  const handleMeleeTargeting = (enabled: boolean) => {
    setMeleeTargeting(enabled);
    saveMeleeTargeting(enabled);
    engineRef.current?.setMeleeTargetingEnabled(enabled);
  };
  const [autoAttackOnFocus, setAutoAttackOnFocus] = useState(loadAutoAttackOnFocus);
  const handleAutoAttackOnFocus = (enabled: boolean) => {
    setAutoAttackOnFocus(enabled);
    saveAutoAttackOnFocus(enabled);
    engineRef.current?.setAutoAttackOnFocus(enabled);
  };
  const handleOpenNearbyShop = useCallback(() => {
    const shop = nearbyShopModal(engineRef.current);
    if (shop) setActiveModal(shop);
  }, []);
  const [muted, setMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState(() => soundFX.getVolume());
  const handleVolume = (value: number) => {
    soundFX.setVolume(value);
    setVolume(soundFX.getVolume());
    saveGameVolume(soundFX.getVolume());
  };
  const [channelVolumes, setChannelVolumes] = useState(() => ({
    sfx: soundFX.getChannelVolume('sfx'),
    voice: soundFX.getChannelVolume('voice'),
  }));
  const handleChannelVolume = (channel: AudioChannel, value: number) => {
    soundFX.setChannelVolume(channel, value);
    const normalized = soundFX.getChannelVolume(channel);
    setChannelVolumes(previous => ({ ...previous, [channel]: normalized }));
    saveChannelVolume(channel, normalized);
  };
  const [existingSave, setExistingSave] = useState<PlayerSaveData | null>(() => loadSaveData());
  const [loadingEntry, setLoadingEntry] = useState<(EntryProgress & { mode: 'story' | 'dev' }) | null>(null);
  const entryRequest = useRef<AbortController | null>(null);
  const [entryError, setEntryError] = useState(false);
  useEffect(() => () => {
    entryRequest.current?.abort();
    engineRef.current?.destroy();
    engineRef.current = null;
  }, []);


  useEffect(() => {
    // Safari/iOS only allows audio playback after a real user gesture. Unlock it
    // before the game loop tries to emit combat sounds from its animation frame.
    const unlockAudio = () => soundFX.unlockFromUserGesture();
    window.addEventListener('pointerdown', unlockAudio, { capture: true, once: true });
    window.addEventListener('touchstart', unlockAudio, { capture: true, once: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { capture: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio, true);
      window.removeEventListener('touchstart', unlockAudio, true);
      window.removeEventListener('keydown', unlockAudio, true);
    };
  }, []);

  const createEngine = useCallback((Engine: typeof YasuoGameEngine) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const engine = new Engine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameStateChange: (nextState) => {
        setGameState(nextState);
        if (nextState !== 'PLAYING') closeIntro();
        if (nextState === 'TITLE_MENU') {
          setExistingSave(loadSaveData());
          setActiveModal(null);
        } else if (nextState === 'PAUSED' || nextState === 'GAME_OVER' || nextState === 'VICTORY') {
          setActiveModal(null);
        }
      },
      onOpenNpc: (npcId, needsIntro) => {
        if (introOpen.current) return;
        const npc = engine.getNpcDialogue(npcId);
        if (!npc) return;
        const mode = needsIntro ? 'intro' : 'merchant';
        const line = mode === 'merchant' && npcId === 'merchant_arelia'
          ? 'Bình Poro còn dùng tốt chứ? Ta có thể giúp ngươi nâng cấp nó.'
          : npc.line;
        introOpen.current = true;
        setIntroAnchor({ id: npcId, ...npc, mode, line });
      },
      onToggleMap: () => {
        if (introOpen.current) return;
        setActiveModal((prev) => (prev === 'WORLD_MAP' ? null : 'WORLD_MAP'));
      },
      onOpenNearbyShop: handleOpenNearbyShop,
      onToggleBag: () => {
        if (introOpen.current) return;
        setActiveModal((prev) => (prev === 'PLAYER_STATS' ? null : 'PLAYER_STATS'));
      },
    });

    engineRef.current = engine;
    engine.startLoop();

    return engine;
  }, [closeIntro, handleOpenNearbyShop]);

  useEffect(() => {
    engineRef.current?.setInputPaused(modalBlocksGameplay(activeModal, loadingEntry !== null));
    if (activeModal) closeIntro();
    if (!activeModal) return;

    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        // Shops are live overlays: Escape closes the shop, not the game.
        if (isShopModal(activeModal)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.repeat) return;
        }
        setActiveModal(null);
      }
    };
    const capture = isShopModal(activeModal);
    window.addEventListener('keydown', onEsc, capture);
    return () => window.removeEventListener('keydown', onEsc, capture);
  }, [activeModal, closeIntro, loadingEntry !== null]);
  // The engine emits a fresh HUD every 65ms while playing. Validate against
  // current coordinates/combat status, not the snapshot taken when opening.
  const distantShop = isShopModal(activeModal) &&
    (gameState !== 'PLAYING' || !canKeepShopOpen(activeModal, engineRef.current));
  useEffect(() => {
    if (distantShop) setActiveModal(previous => previous === activeModal ? null : previous);
  }, [distantShop, activeModal]);
  const visibleModal = distantShop ? null : activeModal;
  const npcAnchor = introAnchor && engineRef.current?.getNpcDialogue(introAnchor.id, true);
  const closeDistantNpc = introAnchor !== null && !npcAnchor;
  useEffect(() => { if (closeDistantNpc) closeIntro(); }, [closeDistantNpc, closeIntro]);

  const handleOpenAudio = useCallback(() => setActiveModal('AUDIO'), []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundFX.toggleMute();
    setMuted(nextMuted);
  }, []);

  const beginEntry = useCallback((kind: 'continue' | 'new' | 'dev') => {
    if (entryRequest.current) return;
    setEntryError(false);
    // Safari requires this call inside the Start/Dev click, not after a Promise.
    soundFX.unlockFromUserGesture();
    const controller = new AbortController();
    entryRequest.current = controller;
    const mode = kind === 'dev' ? 'dev' : 'story';
    const region = kind === 'dev' ? 'ionia_village' :
      kind === 'continue' ? loadSaveData()?.currentRegion ?? 'wasteland_prologue' : 'wasteland_prologue';
    setActiveModal(null);
    const jobs = [
      // The visual module imports renderers and sprite definitions. Keep all of that
      // off the title path; the same bounded entry deadline covers its lazy import.
      async (signal: AbortSignal) => {
        const { getEntryVisuals } = await import('./game/systems/entryAssets');
        if (signal.aborted) return;
        await Promise.allSettled(getEntryVisuals(region, kind === 'dev').map(job =>
          Promise.resolve().then(() => job(signal))));
      },
      () => soundFX.prepareChampionAudio('yasuo'),
    ];
    if (!gameplayUiRef.current) jobs.unshift(async signal => {
      const [{ GameHud }, { NpcDialogue }] = await Promise.all([
        import('./components/GameHud'),
        import('./components/NpcDialogue'),
      ]);
      if (!signal.aborted) gameplayUiRef.current = { GameHud, NpcDialogue };
    });
    // The entry screen prepares optional art and the required game code in parallel.
    let Engine: typeof YasuoGameEngine | undefined;
    if (!engineRef.current) jobs.unshift(async signal => {
      const module = await import('./game/engine');
      if (!signal.aborted) Engine = module.YasuoGameEngine;
    });
    void prepareEntryAssets(jobs, progress => setLoadingEntry({ ...progress, mode }), 5500, controller.signal)
      .finally(() => {
        if (controller.signal.aborted || entryRequest.current !== controller) return;
        entryRequest.current = null;
        setLoadingEntry(null);
        if (!gameplayUiRef.current) { setEntryError(true); return; }
        const engine = engineRef.current ?? (Engine ? createEngine(Engine) : null);
        if (!engine) { setEntryError(true); return; }
        if (kind === 'dev') engine.startDevMode();
        else if (kind === 'new') engine.startNewGame();
        else engine.startOrContinueGame();
      });
  }, [createEngine]);

  const handleStartContinue = useCallback(() => beginEntry('continue'), [beginEntry]);
  const handleNewGame = useCallback(() => {
    if (existingSave || loadSaveData() || gameState !== 'TITLE_MENU') {
      setActiveModal('CONFIRM_NEW_GAME');
      return;
    }
    beginEntry('new');
  }, [beginEntry,existingSave,gameState]);
  const confirmNewGame = useCallback(() => beginEntry('new'), [beginEntry]);
  const handleStartDevMode = useCallback(() => beginEntry('dev'), [beginEntry]);

  useEffect(() => {
    if (gameState !== 'TITLE_MENU' || activeModal !== null || loadingEntry) return;
    const onTitleKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const interactive = Boolean(target?.closest(
        'button, a[href], input, select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="slider"]',
      ));
      if (!isTitleStartShortcut(event, interactive)) return;
      event.preventDefault();
      handleStartContinue();
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, [gameState, activeModal, loadingEntry, handleStartContinue]);

  const handlePause = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('PLAYING');
  }, []);

  const handleRestart = handleNewGame;

  const handleRespawn = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.respawnInVillage();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('TITLE_MENU');
  }, []);

  const handleTriggerSkill = useCallback(
    (skill: 'Q' | 'W' | 'E' | 'R' | 'HP' | 'MP' | 'INTERACT') => {
      if (skill === 'INTERACT' && advanceNpc.current) advanceNpc.current();
      else engineRef.current?.triggerSkillFromUi(skill);
    },
    []
  );

  const handleTouchKey = useCallback((code: string, down: boolean) => {
    engineRef.current?.setTouchKey(code, down);
  }, []);

  // Guard every mutation too: the player can leave range between HUD frames.
  const trade = (action: (engine:YasuoGameEngine) => {ok:boolean;message:string}) => {
    const engine = engineRef.current;
    return guardedShopTrade(activeModal, engine, () => engine
      ? action(engine) : {ok:false,message:'Cửa hàng chưa sẵn sàng.'});
  };

  const handleTravelRegion = useCallback((regionId: RegionId) => {
    return engineRef.current?.travelToRegion(regionId) || false;
  }, []);

  const GameHud = gameplayUiRef.current?.GameHud;
  const NpcDialogue = gameplayUiRef.current?.NpcDialogue;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#070b14]">
      {/* Isolated 60fps Game Viewport */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
      />

      {loadingEntry && <GameLoadingScreen {...loadingEntry} />}
      {entryError && !loadingEntry && (
        <p role="alert" className="fixed inset-x-4 top-20 z-50 mx-auto max-w-md rounded border border-red-300/40 bg-slate-900 px-4 py-3 text-sm text-red-200">
          Không tải được game. Hãy thử lại hoặc tải lại trang.
        </p>
      )}

      {!loadingEntry && gameState === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-20">
          <TitleScreen
            existingSave={existingSave}
            muted={muted}
            onOpenAudio={handleOpenAudio}
            onStartContinue={handleStartContinue}
            onNewGame={handleNewGame}
            onStartDevMode={handleStartDevMode}
          />
        </div>
      )}

      {!loadingEntry && gameState !== 'TITLE_MENU' && GameHud && (
        <GameHud
          hud={hud}
          onPause={handlePause}
          onOpenMap={() => setActiveModal((prev) => (prev === 'WORLD_MAP' ? null : 'WORLD_MAP'))}
          onOpenStats={() => setActiveModal((prev) => (prev === 'PLAYER_STATS' ? null : 'PLAYER_STATS'))}
          onOpenNearbyShop={handleOpenNearbyShop}
          onOpenQuestLog={() => setActiveModal((prev) => (prev === 'QUEST_LOG' ? null : 'QUEST_LOG'))}
          onTriggerSkill={handleTriggerSkill}
          onCycleTarget={() => engineRef.current?.cycleBasicTarget()}
          onTouchKey={handleTouchKey}
        />
      )}

      {!loadingEntry && gameState === 'PLAYING' && hud.isDevMode && (
        <Suspense fallback={null}>
        <DevPanel
          hud={hud}
          onSelectUnit={(unit: DevUnitKind) => engineRef.current?.selectDevUnit(unit)}
          onSpawnUnit={() => engineRef.current?.spawnDevSelectedEnemy()}
          onSpawnPracticeLine={(count) => engineRef.current?.spawnDevPracticeLine(count)}
          onClearUnits={() => engineRef.current?.clearDevEnemies()}
          onTriggerAttack={() => engineRef.current?.triggerDevUnitAttack()}
          onTriggerSkill={handleTriggerSkill}
          onSelectAnimation={(anim) => engineRef.current?.setDevAnimation(anim)}
          onTriggerAirborne={() => engineRef.current?.triggerDevUnitAirborne()}
          onUpdateConfig={(opts) => engineRef.current?.setDevConfig(opts)}
          onResetPlayer={() => engineRef.current?.resetDevPlayerState()}
          onClearLogs={() => engineRef.current?.clearDevLogs()}
          onPanelVisibilityChange={(visible) => engineRef.current?.setDevPanelOpen(visible)}
          onExitDevMode={handleReturnTitle}
        />
        </Suspense>
      )}

      {NpcDialogue && introAnchor && npcAnchor && !activeModal && gameState === 'PLAYING' && (
        <NpcDialogue
          anchor={npcAnchor} advanceRef={advanceNpc} mode={introAnchor.mode} speaker={introAnchor.name} line={introAnchor.line}
          onClaim={claimIntroGift} onClose={closeIntro} onMenu={() => openNpcMenu(introAnchor.mode)}
        />
      )}

      <Suspense fallback={null}>
      {(visibleModal !== null || gameState === 'PAUSED' || gameState === 'GAME_OVER' || gameState === 'VICTORY') && <GameModals
        gameState={gameState}
        activeModal={visibleModal}
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        volume={volume}
        onVolume={handleVolume}
        channelVolumes={channelVolumes}
        onChannelVolume={handleChannelVolume}
        meleeTargeting={meleeTargeting}
        onMeleeTargeting={handleMeleeTargeting}
        autoAttackOnFocus={autoAttackOnFocus}
        onAutoAttackOnFocus={handleAutoAttackOnFocus}
        onOpenSettings={handleOpenAudio}
        onCloseModal={() => setActiveModal(null)}
        onResume={handleResume}
        onRestart={handleRestart}
        onConfirmNewGame={confirmNewGame}
        onRespawn={handleRespawn}
        onReturnTitle={handleReturnTitle}
        onBuyPotion={(type)=>trade(engine=>engine.buyPotion(type))}
        onSellShopItem={(item,quantity)=>trade(engine=>engine.sellShopItem(item,quantity))}
        onBuyTrial={()=>trade(engine=>engine.buyTrialCard())}
        onTrial={(champion)=>{
          const result=engineRef.current?.startChampionTrial(champion)??{ok:false,message:'Chưa sẵn sàng.'};
          if (result.ok) setActiveModal(null);
          return result;
        }}
        onBagAction={(id,action)=>engineRef.current?.actOnBag(id,action)??{ok:false,message:'Ba lô chưa sẵn sàng.'}}
        onBuyIoniaGear={(key)=>trade(engine=>engine.buyIoniaGear(key))}
        onUpgradeHpPotion={()=>trade(engine=>engine.upgradeHpPotion())}
        onUpgradeManaPotion={()=>trade(engine=>engine.upgradeManaPotion())}
        onTravelRegion={handleTravelRegion}
      />}
      </Suspense>
    </main>
  );
}

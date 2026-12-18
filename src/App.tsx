import { useCallback, useEffect, useRef, useState } from 'react';
import { DevPanel } from './components/DevPanel';
import { GameHud } from './components/GameHud';
import { ActiveModalType, GameModals } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { soundFX } from './game/audio';
import { YasuoGameEngine } from './game/engine';
import { loadSaveData } from './game/save';
import { YasuoAnimName } from './game/sprites';
import { DevUnitKind, GameScreenState, HudSnapshot, PlayerSaveData, RegionId } from './game/types';
import { Q3_MIN_COOLDOWN, SWEEPING_BLADE } from './game/worldData';

const DEFAULT_HUD: HudSnapshot = {
  hp: 180,
  maxHp: 180,
  mp: 110,
  maxMp: 110,
  passiveCd: 0,
  passiveMaxCd: 18,
  level: 1,
  exp: 0,
  expToNext: 100,
  gold: 120,
  hpPotions: 0,
  firstPotionGranted: false,
  hpPotionHealPercent: 8,
  hpPotionCapacity: 2,
  mpPotions: 3,
  windElixirs: 2,
  windBuffTimer: 0,
  hpPotionCooldown: 0,
  hpPotionRegenTimer: 0,
  hpPotionRegenMaxDuration: 0,
  mpPotionCooldown: 0,
  maxPotionCooldown: 1,
  weaponTier: 0,
  armorTier: 0,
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
  yoneSpiritTimer: null,
  yoneRecallTimer: null,
  devSelectedUnit: 'wasteland_stalker',
  devTimeScale: 1,
  devGodMode: true,
  devNoCooldown: true,
  devEnemyAiActive: false,
  devYasuoAnimOverride: 'auto',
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

  const [gameState, setGameState] = useState<GameScreenState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [areliaFirstGift, setAreliaFirstGift] = useState(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [existingSave, setExistingSave] = useState<PlayerSaveData | null>(() => loadSaveData());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new YasuoGameEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameStateChange: (nextState) => {
        setGameState(nextState);
        if (nextState === 'TITLE_MENU') {
          setExistingSave(loadSaveData());
          setActiveModal(null);
        } else if (nextState === 'PAUSED' || nextState === 'GAME_OVER' || nextState === 'VICTORY') {
          setActiveModal(null);
        }
      },
      onOpenNpc: (npcId, firstPotionGift) => {
        setAreliaFirstGift(firstPotionGift);
        setActiveModal(npcId === 'elder_souma' ? 'NPC_ELDER' : 'NPC_MERCHANT');
      },
      onToggleMap: () => {
        setActiveModal((prev) => (prev === 'WORLD_MAP' ? null : 'WORLD_MAP'));
      },
      onToggleBag: () => {
        setActiveModal((prev) => (prev === 'BAG_UPGRADE' ? null : 'BAG_UPGRADE'));
      },
    });

    engineRef.current = engine;
    engine.startLoop();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setInputPaused(activeModal !== null);
    if (!activeModal) return;

    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [activeModal]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundFX.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleStartContinue = useCallback(() => {
    engineRef.current?.startOrContinueGame();
  }, []);

  const handleNewGame = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleStartDevMode = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.startDevMode();
  }, []);

  const handlePause = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('PLAYING');
  }, []);

  const handleRestart = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.startNewGame();
  }, []);

  const handleRespawn = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.respawnInVillage();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setGameState('TITLE_MENU');
  }, []);

  const handleTriggerSkill = useCallback(
    (skill: 'Q' | 'W' | 'E' | 'R' | 'HP' | 'MP' | 'WIND' | 'INTERACT') => {
      engineRef.current?.triggerSkillFromUi(skill);
    },
    []
  );

  const handleTouchKey = useCallback((code: string, down: boolean) => {
    engineRef.current?.setTouchKey(code, down);
  }, []);

  const handleBuyPotion = useCallback((type: 'hp' | 'mp' | 'wind') => {
    return engineRef.current?.buyPotion(type) || { ok: false, message: 'Lỗi cửa hàng' };
  }, []);

  const handleUpgradeWeapon = useCallback(() => {
    return engineRef.current?.upgradeWeapon() || { ok: false, message: 'Lỗi rèn kiếm' };
  }, []);

  const handleUpgradeArmor = useCallback(() => {
    return engineRef.current?.upgradeArmor() || { ok: false, message: 'Lỗi nâng giáp' };
  }, []);

  const handleUpgradeHpPotion = useCallback(() => {
    return engineRef.current?.upgradeHpPotion() || { ok: false, message: 'Lỗi nâng bình máu' };
  }, []);

  const handleTravelRegion = useCallback((regionId: RegionId) => {
    return engineRef.current?.travelToRegion(regionId) || false;
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070b14]">
      {/* Isolated 60fps Game Viewport */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
      />

      {gameState === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-20">
          <TitleScreen
            existingSave={existingSave}
            muted={muted}
            onToggleMute={handleToggleMute}
            onStartContinue={handleStartContinue}
            onNewGame={handleNewGame}
            onStartDevMode={handleStartDevMode}
          />
        </div>
      )}

      {gameState !== 'TITLE_MENU' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onOpenMap={() => setActiveModal((prev) => (prev === 'WORLD_MAP' ? null : 'WORLD_MAP'))}
          onOpenBag={() => setActiveModal((prev) => (prev === 'BAG_UPGRADE' ? null : 'BAG_UPGRADE'))}
          onTriggerSkill={handleTriggerSkill}
          onTouchKey={handleTouchKey}
        />
      )}

      {gameState === 'PLAYING' && hud.isDevMode && (
        <DevPanel
          hud={hud}
          onSelectUnit={(unit: DevUnitKind) => engineRef.current?.selectDevUnit(unit)}
          onSpawnUnit={() => engineRef.current?.spawnDevSelectedEnemy()}
          onClearUnits={() => engineRef.current?.clearDevEnemies()}
          onTriggerAttack={() => engineRef.current?.triggerDevUnitAttack()}
          onTriggerSkill={handleTriggerSkill}
          onTriggerAirborne={() => engineRef.current?.triggerDevUnitAirborne()}
          onSelectYasuoAnim={(anim: YasuoAnimName | 'auto') => engineRef.current?.setDevYasuoAnim(anim)}
          onUpdateConfig={(opts) => engineRef.current?.setDevConfig(opts)}
          onResetPlayer={() => engineRef.current?.resetDevPlayerState()}
          onClearLogs={() => engineRef.current?.clearDevLogs()}
          onPanelVisibilityChange={(visible) => engineRef.current?.setDevPanelOpen(visible)}
          onExitDevMode={handleReturnTitle}
        />
      )}

      <GameModals
        gameState={gameState}
        activeModal={activeModal}
        areliaFirstGift={areliaFirstGift}
        hud={hud}
        onCloseModal={() => setActiveModal(null)}
        onResume={handleResume}
        onRestart={handleRestart}
        onRespawn={handleRespawn}
        onReturnTitle={handleReturnTitle}
        onBuyPotion={handleBuyPotion}
        onUpgradeWeapon={handleUpgradeWeapon}
        onUpgradeArmor={handleUpgradeArmor}
        onUpgradeHpPotion={handleUpgradeHpPotion}
        onTravelRegion={handleTravelRegion}
      />
    </main>
  );
}

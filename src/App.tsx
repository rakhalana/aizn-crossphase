import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { lockMobileLandscape } from './app/mobileOrientation';
import { soundEngine } from './audio/SoundEngine';
import {
  filterReleasedSquad,
  getContentGate,
  isStageReleased,
} from './config/contentGate';
import { t } from './data/i18n';
import { getStageByNumber } from './data/stages';
import { generateStageWaveRosters } from './engine/battleEngine';
import type {
  BattleSetup,
  CharacterPreBattleAllocation,
  TeamId,
} from './engine/types';
import {
  type BattleResultSummary,
  buildHeroLevelsMap,
  createDefaultSaveData,
  type GameSettings,
  loadSaveData,
  markTutorialFlag,
  persistSaveData,
  recordStageVictory,
  type SaveData,
  saveStageAllocationPreset,
  setActiveSquadPreset,
  unlockHeroOverdrive,
  updateHeroBuild,
  updateSquadPreset,
  upgradeHeroLevelCap,
} from './storage/saveStore';
import { LandscapeGuard } from './ui/components/LandscapeGuard';
import { LoadingScreen } from './ui/components/LoadingScreen';
import { SettingsModal } from './ui/components/SettingsModal';
import type { BattleRewardSummary } from './ui/screens/BattleScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

const BattleScreen = lazy(() =>
  import('./ui/screens/BattleScreen').then((m) => ({ default: m.BattleScreen })),
);
const CodexScreen = lazy(() =>
  import('./ui/screens/CodexScreen').then((m) => ({ default: m.CodexScreen })),
);
const LocalDraftScreen = lazy(() =>
  import('./ui/screens/LocalDraftScreen').then((m) => ({ default: m.LocalDraftScreen })),
);
const PreBattlePrepScreen = lazy(() =>
  import('./ui/screens/PreBattlePrepScreen').then((m) => ({ default: m.PreBattlePrepScreen })),
);
const loadStageSelectScreen = () => import('./ui/screens/StageSelectScreen');
const StageSelectScreen = lazy(() =>
  loadStageSelectScreen().then((m) => ({ default: m.StageSelectScreen })),
);

type AppRoute =
  | 'title'
  | 'codex'
  | 'stage_select'
  | 'prep'
  | 'local_draft'
  | 'battle';

interface PrepSession {
  stageNumber: number;
  seed: number;
  enemyWaves: string[][];
}

export default function App() {
  const contentGate = useMemo(() => getContentGate(), []);
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [route, setRoute] = useState<AppRoute>('title');
  const [seamWipeKey, setSeamWipeKey] = useState(0);
  const [codexReturnRoute, setCodexReturnRoute] = useState<AppRoute>('title');

  const navigateRoute = (nextRoute: AppRoute) => {
    if (nextRoute === 'local_draft' && !contentGate.allowLocalDraft) {
      return;
    }
    setSeamWipeKey((k) => k + 1);
    setRoute(nextRoute);
  };
  const [showSettings, setShowSettings] = useState(false);

  const [prepSession, setPrepSession] = useState<PrepSession | null>(null);
  const [activeBattleSetup, setActiveBattleSetup] = useState<BattleSetup | null>(null);
  const [rewardSummary, setRewardSummary] = useState<BattleRewardSummary | null>(null);
  const [seedCounter, setSeedCounter] = useState(() => (Date.now() % 100000) + 100);

  useEffect(() => {
    void lockMobileLandscape();
  }, []);

  useEffect(() => {
    soundEngine.setMuted(saveData.settings.muted);
    soundEngine.setVolume(saveData.settings.sfxVolume);
    soundEngine.setBgmVolume(saveData.settings.bgmVolume);
    soundEngine.setBgmMuted(saveData.settings.bgmMuted);
  }, [
    saveData.settings.muted,
    saveData.settings.sfxVolume,
    saveData.settings.bgmVolume,
    saveData.settings.bgmMuted,
  ]);

  // Drive MusicDirector BGM themes cleanly across routes (TitleScreen manages its own silent waiting gate)
  useEffect(() => {
    if (route === 'title') return;
    if (route === 'battle' && activeBattleSetup) {
      const stg = activeBattleSetup.stageNumber;
      const isBossStage = stg === 5 || stg === 8 || stg === 10;
      soundEngine.setMusicTheme(isBossStage ? 'boss' : 'combat');
      return;
    }
    soundEngine.setMusicTheme('menu');
  }, [route, activeBattleSetup]);

  const nextSeed = (): number => {
    const val = seedCounter + 1;
    setSeedCounter(val);
    return val;
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSaveData((prev) => {
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      persistSaveData(next);
      return next;
    });
  };

  const handleResetSave = () => {
    const fresh: SaveData = {
      ...createDefaultSaveData(),
      settings: saveData.settings,
    };
    persistSaveData(fresh);
    setSaveData(fresh);
  };

  const handleImportSave = (imported: SaveData) => {
    setSaveData(imported);
  };

  const handleUpgradeLevelCap = (characterId: string) => {
    setSaveData((prev) => upgradeHeroLevelCap(prev, characterId).nextSave);
  };

  const handleUnlockOverdrive = (characterId: string) => {
    setSaveData((prev) => unlockHeroOverdrive(prev, characterId).nextSave);
  };

  const handleUpdateHeroBuild = (
    characterId: string,
    patch: { skillBranch?: 'A' | 'B'; statTuning?: 'spd' | 'atk' | 'eff_res' },
  ) => {
    setSaveData((prev) => updateHeroBuild(prev, characterId, patch));
  };

  const handleSelectSquadPreset = (presetIndex: number) => {
    setSaveData((prev) => setActiveSquadPreset(prev, presetIndex));
  };

  const handleUpdateSquadPreset = (
    presetIndex: number,
    patch: { name?: string; squadIds?: string[] },
  ) => {
    setSaveData((prev) => updateSquadPreset(prev, presetIndex, patch));
  };

  const openCodexFrom = (from: AppRoute) => {
    setCodexReturnRoute(from);
    navigateRoute('codex');
  };

  const openStagePrep = (stageNumber: number) => {
    if (!isStageReleased(stageNumber, contentGate)) return;
    const seed = nextSeed();
    const generated = generateStageWaveRosters(stageNumber, seed);
    setPrepSession({
      stageNumber,
      seed,
      enemyWaves: generated.waves,
    });
    setRewardSummary(null);
    navigateRoute('prep');
  };

  const launchCampaignBattle = (
    squadIds: string[],
    allocations: Record<string, CharacterPreBattleAllocation>,
  ) => {
    if (!prepSession || !isStageReleased(prepSession.stageNumber, contentGate)) return;
    const stage = getStageByNumber(prepSession.stageNumber);
    const activeSquadIds = stage.fixedSquadIds
      ? filterReleasedSquad(stage.fixedSquadIds, contentGate, stage.fixedSquadIds.length)
      : filterReleasedSquad(squadIds, contentGate);

    if (!stage.fixedSquadIds) {
      setSaveData((prev) =>
        saveStageAllocationPreset(prev, prepSession.stageNumber, activeSquadIds, allocations),
      );
    }

    setRewardSummary(null);
    setActiveBattleSetup({
      mode: 'vs_ai',
      seed: prepSession.seed,
      stageNumber: prepSession.stageNumber,
      teamACharacterIds: activeSquadIds,
      teamBCharacterIds: prepSession.enemyWaves[0],
      teamBWaveCharacterIds: prepSession.enemyWaves,
      teamBStatScale: stage.waves[0]?.statScale ?? 1,
      teamAAllocations: allocations,
      teamAHeroLevels: buildHeroLevelsMap(saveData, activeSquadIds),
      surviveTurns: stage.surviveTurns,
      turnReinforcements: stage.turnReinforcements,
      enemyInitialSeamShellSlots: Object.fromEntries(
        stage.waves
          .map((w, idx) => [idx, w.seamShellSlots ?? []] as const)
          .filter(([, slots]) => slots.length > 0),
      ),
    });
    navigateRoute('battle');
  };

  const launchLocalBattle = (teamAIds: string[], teamBIds: string[]) => {
    if (!contentGate.allowLocalDraft) return;
    const seed = nextSeed();
    setPrepSession(null);
    setRewardSummary(null);
    setActiveBattleSetup({
      mode: 'local_draft',
      seed,
      teamACharacterIds: [...teamAIds],
      teamBCharacterIds: [...teamBIds],
    });
    navigateRoute('battle');
  };

  const launchQuickSkirmish = () => {
    if (!contentGate.allowQuickSkirmish) return;
    const seed = nextSeed();
    setPrepSession(null);
    setRewardSummary(null);
    setActiveBattleSetup({
      mode: 'vs_ai',
      seed,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['isolde', 'malakor', 'noel', 'vespera'],
    });
    navigateRoute('battle');
  };

  const handleMarkTutorialSeen = (flagId: string) => {
    setSaveData((prev) => markTutorialFlag(prev, flagId));
  };

  const handleBattleFinished = (
    winner: TeamId,
    _turnCount: number,
    summary?: BattleResultSummary,
  ) => {
    if (!activeBattleSetup?.stageNumber) return;
    if (winner !== 'teamA') return;

    const stageNumber = activeBattleSetup.stageNumber;
    const result = recordStageVictory(
      saveData,
      stageNumber,
      contentGate,
      summary,
      activeBattleSetup.teamACharacterIds,
    );
    setSaveData(result.nextSave);
    setRewardSummary({
      stageNumber,
      shardsEarned: result.shardsEarned,
      xpEarned: result.xpEarned,
      starsEarned: result.starsEarned,
      firstClear: result.firstClear,
      newlyUnlockedCharacterId: result.newlyUnlockedCharacterId,
      newlyUnlockedCharacterIds: result.newlyUnlockedCharacterIds,
      hasNextStage: isStageReleased(stageNumber + 1, contentGate),
      earnedEmblem: result.earnedEmblem,
    });
  };

  let screen = (
    <TitleScreen
      saveData={saveData}
      contentGate={contentGate}
      onPreloadCampaign={() => {
        void loadStageSelectScreen();
      }}
      onOpenCampaign={() => navigateRoute('stage_select')}
      onOpenLocalDraft={() => navigateRoute('local_draft')}
      onStartQuickSkirmish={launchQuickSkirmish}
      onOpenCodex={() => openCodexFrom('title')}
      onOpenSettings={() => setShowSettings(true)}
      onUpdateSettings={handleUpdateSettings}
    />
  );

  if (route === 'codex') {
    screen = (
      <CodexScreen
        saveData={saveData}
        contentGate={contentGate}
        onUpgradeLevelCap={handleUpgradeLevelCap}
        onUnlockOverdrive={handleUnlockOverdrive}
        onUpdateHeroBuild={handleUpdateHeroBuild}
        onBack={() => navigateRoute(codexReturnRoute)}
      />
    );
  } else if (route === 'stage_select') {
    screen = (
      <StageSelectScreen
        saveData={saveData}
        contentGate={contentGate}
        onSelectStage={openStagePrep}
        onOpenCodex={() => openCodexFrom('stage_select')}
        onBack={() => navigateRoute('title')}
      />
    );
  } else if (route === 'prep' && prepSession) {
    screen = (
      <PreBattlePrepScreen
        stageNumber={prepSession.stageNumber}
        enemyWaves={prepSession.enemyWaves}
        saveData={saveData}
        contentGate={contentGate}
        onSelectPreset={handleSelectSquadPreset}
        onUpdatePreset={handleUpdateSquadPreset}
        onLaunchBattle={launchCampaignBattle}
        onOpenCodex={() => openCodexFrom('prep')}
        onBack={() => navigateRoute('stage_select')}
      />
    );
  } else if (route === 'local_draft' && contentGate.allowLocalDraft) {
    screen = (
      <LocalDraftScreen
        onLaunchLocalBattle={launchLocalBattle}
        onBack={() => navigateRoute('title')}
      />
    );
  } else if (route === 'battle' && activeBattleSetup) {
    const stageNum = activeBattleSetup.stageNumber;
    const isLocal = activeBattleSetup.mode === 'local_draft';
    screen = (
      <BattleScreen
        setup={activeBattleSetup}
        settings={saveData.settings}
        tutorialFlags={saveData.tutorialFlags}
        onMarkTutorialSeen={handleMarkTutorialSeen}
        contentGate={contentGate}
        rewardSummary={rewardSummary}
        onBattleFinished={handleBattleFinished}
        onUpdateSettings={handleUpdateSettings}
        onOpenSettings={() => setShowSettings(true)}
        onExit={() => navigateRoute(stageNum ? 'stage_select' : 'title')}
        onRematch={() => {
          if (stageNum) {
            openStagePrep(stageNum);
          } else if (isLocal) {
            launchLocalBattle(
              activeBattleSetup.teamACharacterIds,
              activeBattleSetup.teamBCharacterIds,
            );
          } else {
            launchQuickSkirmish();
          }
        }}
        onAdjustPrep={stageNum ? () => openStagePrep(stageNum) : undefined}
        onNewDraft={
          isLocal && contentGate.allowLocalDraft ? () => navigateRoute('local_draft') : undefined
        }
        onNextStage={
          stageNum && isStageReleased(stageNum + 1, contentGate)
            ? () => openStagePrep(stageNum + 1)
            : undefined
        }
        onOpenCodex={stageNum ? () => openCodexFrom('stage_select') : undefined}
      />
    );
  }

  const loadingLabel =
    route === 'stage_select'
      ? t(saveData.settings.language, 'loading.map')
      : route === 'codex'
        ? t(saveData.settings.language, 'loading.codex')
        : route === 'prep'
          ? t(saveData.settings.language, 'loading.prep')
          : route === 'local_draft'
            ? t(saveData.settings.language, 'loading.draft')
            : t(saveData.settings.language, 'loading.title');

  return (
    <>
      <Suspense fallback={<LoadingScreen language={saveData.settings.language} label={loadingLabel} />}>
        {screen}
      </Suspense>
      {seamWipeKey > 0 && (
        <div
          key={seamWipeKey}
          aria-hidden="true"
          className="animate-seam-wipe pointer-events-none fixed inset-y-0 left-0 z-50 w-1/3"
          style={{
            background:
              'linear-gradient(90deg, rgba(207,198,240,0) 0%, rgba(207,198,240,0.68) 48%, rgba(244,240,232,0.85) 52%, rgba(207,198,240,0) 100%)',
          }}
        />
      )}
      <LandscapeGuard />
      {showSettings && (
        <SettingsModal
          saveData={saveData}
          settings={saveData.settings}
          onUpdateSettings={handleUpdateSettings}
          onImportSave={handleImportSave}
          onResetSave={handleResetSave}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}

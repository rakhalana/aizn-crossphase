import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BattleCoordinator,
  type FloatingCallout,
  type TotalDamageReadout,
  type UltimateCutIn,
} from '../../app/BattleCoordinator';
import { t } from '../../data/i18n';
import { soundEngine } from '../../audio/SoundEngine';
import { type ContentGateConfig, getContentGate } from '../../config/contentGate';
import { getCharacterById } from '../../data/characters';
import { type DialogueLine, STAGE_DIALOGUES } from '../../data/dialogues';
import { getShortName } from '../../data/displayMeta';
import { DOMAIN_META } from '../../data/domains';
import { PALETTE } from '../../data/palette';
import { getStageByNumber } from '../../data/stages';
import { resolveActiveTutorialHint } from '../../data/tutorial';
import {
  getEffectiveSkill,
  getValidTargetIds,
  hasStatus,
  previewAction,
} from '../../engine/resolver';
import { getOrderedLivingUnits } from '../../engine/timeline';
import type {
  ActionKind,
  ActionPreview,
  BattleSetup,
  BattleState,
  ChannelBreakCondition,
  SurgeCardId,
  TeamId,
} from '../../engine/types';
import { ArenaScene, type ProjectedAnchor } from '../../scene/ArenaScene';
import { CutsceneDirector } from '../../scene/CutsceneDirector';
import { resolveStageLocation } from '../../scene/StageBackdropBuilder';
import type { BattleResultSummary, GameSettings } from '../../storage/saveStore';
import { ActionBar } from '../components/ActionBar';
import { DialogueOverlay } from '../components/DialogueOverlay';
import { InspectDrawer } from '../components/InspectDrawer';
import { KaelenUltimateOverlay } from '../components/KaelenUltimateOverlay';
import { SurgeModal } from '../components/SurgeModal';
import type { UltimateOverlayState } from '../../proto/protoTypes';
import { StatusPill } from '../components/TacticalBadges';
import { TacticalPreviewBar } from '../components/TacticalPreviewBar';
import { UltimateBar } from '../components/UltimateBar';
import { UltimateCutInSlash } from '../components/UltimateCutInSlash';
import {
  BasicAttackIcon,
  BreakIcon,
  CameraIcon,
  DomainIcon,
  GuardShieldIcon,
  SkillBurstIcon,
  SpCrystalIcon,
  TargetingReticleSvg,
  UltimateCrestIcon,
} from '../icons/GameIcons';

export interface BattleRewardSummary {
  stageNumber: number;
  shardsEarned: number;
  xpEarned?: number;
  starsEarned?: number;
  firstClear: boolean;
  newlyUnlockedCharacterId: string | null;
  newlyUnlockedCharacterIds?: string[];
  hasNextStage: boolean;
  earnedEmblem?: boolean;
}

interface BattleScreenProps {
  setup: BattleSetup;
  settings: GameSettings;
  tutorialFlags?: Readonly<Record<string, boolean>>;
  onMarkTutorialSeen?: (flagId: string) => void;
  contentGate?: ContentGateConfig;
  rewardSummary?: BattleRewardSummary | null;
  onBattleFinished?: (winner: TeamId, turnCount: number, summary?: BattleResultSummary) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings?: () => void;
  onExit: () => void;
  onRematch: () => void;
  onNextStage?: () => void;
  onAdjustPrep?: () => void;
  onNewDraft?: () => void;
  onOpenCodex?: () => void;
}

const CHANNEL_BREAK_PLAIN: Record<ChannelBreakCondition, string> = {
  hard_cc: 'Break with Stun or Seal',
  shield_break: 'Shatter Barrier to Break',
  cross_phase: 'Break with Crossphase',
  cross_phase_or_hard_cc: 'Break with Stun or Crossphase',
};

const REACTION_FIRST_EXPLAINER: Record<string, string> = {
  'CROSSPHASE: FRACTURE!': 'Axiom strike shattered a Rite Sigil for bonus shockwave impact.',
  'CROSSPHASE: COLLAPSE!': 'Rite strike detonated Vector Lock, piercing armor and delaying tempo.',
};

/**
 * Dual-Dialect Battle HUD & Living 3D Cutscene Host (Tahap 4 Vertical Slice):
 * - Living 3D CutsceneDirector + letterboxed subtitle overlay (zero 2D portrait boxes).
 * - Floating enemy HP bars with pulsing Ghost HP Preview (#D97B48) & Boss Telegraph Break icon.
 * - Top-left Horizontal Circular Turn Ribbon (zero AV numbers by default).
 * - Bottom-left Dual-Dialect Squad Rail (Axiom Porcelain / Rite Ink + #CFC6F0 Seam).
 * - Bottom-right 5-Bead Brass Abacus-Rosary SP Rail (LCP-04) + 3 Circular Action Dials.
 */
export function BattleScreen({
  setup,
  settings,
  tutorialFlags,
  onMarkTutorialSeen,
  contentGate,
  rewardSummary,
  onBattleFinished,
  onUpdateSettings,
  onOpenSettings,
  onExit,
  onRematch,
  onNextStage,
  onAdjustPrep,
  onNewDraft,
  onOpenCodex,
}: BattleScreenProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaScene | null>(null);
  const directorRef = useRef<CutsceneDirector | null>(null);
  const coordinatorRef = useRef<BattleCoordinator | null>(null);
  const finishReportedRef = useRef(false);
  const seenReactionsRef = useRef<Set<string>>(new Set());
  const readyUltMemoryRef = useRef<Set<string>>(new Set());

  const onBattleFinishedRef = useRef(onBattleFinished);
  onBattleFinishedRef.current = onBattleFinished;

  const stageDialogue = setup.stageNumber ? STAGE_DIALOGUES[setup.stageNumber] : undefined;
  const stageMeta = setup.stageNumber ? getStageByNumber(setup.stageNumber) : null;

  const [battleState, setBattleState] = useState<BattleState | null>(null);
  const [animating, setAnimating] = useState(false);
  const [selectedAction, setSelectedAction] = useState<Exclude<ActionKind, 'ultimate'>>('basic');
  const [pushArmed, setPushArmed] = useState(false);
  const [pendingUltUnitId, setPendingUltUnitId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [overviewCamera, setOverviewCamera] = useState(false);

  const [anchors, setAnchors] = useState<Record<string, ProjectedAnchor>>({});
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [cutIn, setCutIn] = useState<UltimateCutIn | null>(null);
  const [kaelenOverlay, setKaelenOverlay] = useState<UltimateOverlayState | null>(null);
  const [totalDamage, setTotalDamage] = useState<TotalDamageReadout | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const totalDamageTimerRef = useRef<number | null>(null);
  const [midBattleBark, setMidBattleBark] = useState<DialogueLine | null>(null);
  const [reactionBanner, setReactionBanner] = useState<{
    title: string;
    detail?: string;
  } | null>(null);

  const [dialoguePhase, setDialoguePhase] = useState<'pre' | 'post' | null>(() =>
    stageDialogue && stageDialogue.preBattle.length > 0 ? 'pre' : null,
  );
  const [postDialogueDone, setPostDialogueDone] = useState(false);

  const validTargetsRef = useRef<string[]>([]);
  const selectedTargetIdRef = useRef<string | null>(null);
  const canDirectTapRef = useRef(false);
  const executeActionRef = useRef<() => void>(() => {});

  const activeTutorialHint = useMemo(
    () =>
      resolveActiveTutorialHint(
        setup.stageNumber,
        battleState,
        tutorialFlags ?? {},
      ),
    [setup.stageNumber, battleState, tutorialFlags],
  );

  // Initialize ArenaScene, CutsceneDirector & BattleCoordinator
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    finishReportedRef.current = false;
    readyUltMemoryRef.current.clear();

    const hasPreDialogue = Boolean(stageDialogue && stageDialogue.preBattle.length > 0);
    setDialoguePhase(hasPreDialogue ? 'pre' : null);
    setPostDialogueDone(false);
    setMidBattleBark(null);
    setReactionBanner(null);

    // Eagerly preload Kaelen v2.4 Cut-In sprite & BG so first Ultimate has zero frame blink!
    for (const url of [
      '/assets/proto/kaelen_ult_cutin_anim.png',
      '/assets/proto/kaelen_ult_cutin_bg.png',
    ]) {
      const img = new Image();
      img.src = url;
    }

    const coordinator = new BattleCoordinator(
      setup,
      {
        onStateChanged: (next) => {
          setBattleState(next);
          // Play Ultimate-ready lock chime once per unit charge cycle
          for (const u of next.units) {
            if (u.team === 'teamA' && u.alive && u.energy >= 100) {
              if (!readyUltMemoryRef.current.has(u.unitId)) {
                readyUltMemoryRef.current.add(u.unitId);
                soundEngine.playUltimateReadyChime(u.faction);
              }
            } else {
              readyUltMemoryRef.current.delete(u.unitId);
            }
          }
          if (next.phase === 'finished' && next.winner && !finishReportedRef.current) {
            finishReportedRef.current = true;
            onBattleFinishedRef.current?.(next.winner, next.turnCount, {
              allyKoCount: next.allyKoCount,
              playerTurnsElapsed: next.playerTurnsElapsed,
              reactionsTriggered: next.reactionsTriggered,
              seamShellsBroken: next.seamShellsBroken,
              channelsBroken: next.channelsBroken,
            });
          }
        },
        onAnimatingChanged: (flag) => setAnimating(flag),
        onCutIn: (banner) => setCutIn(banner),
        onKaelenOverlay: (ov) => setKaelenOverlay(ov),
        onTotalDamage: (readout) => {
          setTotalDamage(readout);
          if (totalDamageTimerRef.current !== null) {
            window.clearTimeout(totalDamageTimerRef.current);
          }
          if (readout?.final) {
            totalDamageTimerRef.current = window.setTimeout(() => {
              setTotalDamage(null);
            }, 1350);
          }
        },
        onMidBattleBark: (line) => {
          setMidBattleBark(line);
          window.setTimeout(() => {
            setMidBattleBark((cur) => (cur === line ? null : cur));
          }, 5200);
        },
        onCallout: (callout) => {
          if (callout.tone === 'reaction' && REACTION_FIRST_EXPLAINER[callout.text]) {
            const firstTime = !seenReactionsRef.current.has(callout.text);
            seenReactionsRef.current.add(callout.text);
            const cleanTitle = callout.text.replace('!', '');
            setReactionBanner({
              title: cleanTitle,
              detail: firstTime ? REACTION_FIRST_EXPLAINER[callout.text] : undefined,
            });
            window.setTimeout(() => setReactionBanner(null), 2100);
          }
          setCallouts((prev) => [...prev.slice(-14), callout]);
          window.setTimeout(() => {
            setCallouts((prev) => prev.filter((c) => c.id !== callout.id));
          }, 1100);
        },
      },
      hasPreDialogue,
    );
    coordinator.setSpeedMultiplier(settings.speedMultiplier);
    coordinator.setAutoBattle(Boolean(settings.autoBattle));
    coordinator.setFxPreferences(Boolean(settings.reducedFx), Boolean(settings.reduceFlash));

    const scene = new ArenaScene(
      container,
      {
        onProjectionsUpdated: (nextAnchors) => setAnchors(nextAnchors),
        onUnitClick: (unitId) => {
          if (validTargetsRef.current.includes(unitId)) {
            if (selectedTargetIdRef.current === unitId && canDirectTapRef.current) {
              executeActionRef.current();
            } else {
              soundEngine.playAxiomClick();
              setSelectedTargetId(unitId);
            }
          } else {
            soundEngine.playRiteClick();
            setInspectedUnitId(unitId);
          }
        },
      },
      settings.quality,
      resolveStageLocation(setup.stageNumber, setup.mode),
    );

    const director = new CutsceneDirector(scene);
    coordinatorRef.current = coordinator;
    sceneRef.current = scene;
    directorRef.current = director;
    coordinator.attachScene(scene);

    if (hasPreDialogue) {
      director.begin(setup.stageNumber, 'preBattle');
    }

    return () => {
      director.end();
      coordinator.dispose();
      scene.dispose();
      directorRef.current = null;
      coordinatorRef.current = null;
      sceneRef.current = null;
    };
  }, [setup]);

  // Trigger Post-Battle Living 3D Cutscene on Campaign Victory
  useEffect(() => {
    if (
      battleState?.phase === 'finished' &&
      battleState.winner === 'teamA' &&
      stageDialogue &&
      stageDialogue.postBattle.length > 0 &&
      !postDialogueDone &&
      dialoguePhase !== 'post'
    ) {
      setDialoguePhase('post');
      directorRef.current?.begin(setup.stageNumber, 'postBattle');
    }
  }, [
    battleState?.phase,
    battleState?.winner,
    stageDialogue,
    postDialogueDone,
    dialoguePhase,
    setup.stageNumber,
  ]);

  // Sync runtime speed, auto-battle, FX accessibility & quality changes
  useEffect(() => {
    coordinatorRef.current?.setSpeedMultiplier(settings.speedMultiplier);
    coordinatorRef.current?.setAutoBattle(Boolean(settings.autoBattle));
    coordinatorRef.current?.setFxPreferences(
      Boolean(settings.reducedFx),
      Boolean(settings.reduceFlash),
    );
    sceneRef.current?.setQuality(settings.quality);
  }, [
    settings.speedMultiplier,
    settings.autoBattle,
    settings.reducedFx,
    settings.reduceFlash,
    settings.quality,
  ]);

  const activeUnit = useMemo(() => {
    if (!battleState?.activeUnitId) return null;
    return battleState.units.find((u) => u.unitId === battleState.activeUnitId) ?? null;
  }, [battleState]);

  const isLocalMode = battleState?.mode === 'local_draft';
  const controlledTeam = useMemo(() => {
    if (!battleState) return 'teamA' as const;
    if (battleState.phase === 'awaiting_interrupt_window' && battleState.interruptWindowTeam) {
      return battleState.interruptWindowTeam;
    }
    if (isLocalMode && activeUnit) {
      return activeUnit.team;
    }
    return 'teamA' as const;
  }, [battleState, isLocalMode, activeUnit]);

  const canControlNormalTurn =
    dialoguePhase === null &&
    Boolean(battleState && activeUnit) &&
    battleState?.phase === 'awaiting_action' &&
    !animating &&
    (isLocalMode || activeUnit?.team === 'teamA');

  const isInterruptWindow =
    dialoguePhase === null &&
    battleState?.phase === 'awaiting_interrupt_window' &&
    !animating;

  useEffect(() => {
    setSelectedAction('basic');
    setPushArmed(false);
    setPendingUltUnitId(null);
  }, [activeUnit?.unitId, battleState?.phase]);

  const validTargetIds = useMemo(() => {
    if (!battleState || animating || dialoguePhase !== null) return [];
    if (pendingUltUnitId) {
      return getValidTargetIds(battleState, pendingUltUnitId, 'ultimate');
    }
    if (canControlNormalTurn && activeUnit) {
      return getValidTargetIds(battleState, activeUnit.unitId, selectedAction);
    }
    return [];
  }, [
    battleState,
    animating,
    dialoguePhase,
    pendingUltUnitId,
    canControlNormalTurn,
    activeUnit,
    selectedAction,
  ]);

  useEffect(() => {
    validTargetsRef.current = validTargetIds;
    if (validTargetIds.length === 0) {
      selectedTargetIdRef.current = null;
      sceneRef.current?.setTargetHighlights([], null);
      return;
    }
    const resolved =
      selectedTargetId && validTargetIds.includes(selectedTargetId)
        ? selectedTargetId
        : validTargetIds[0];
    selectedTargetIdRef.current = resolved;
    if (resolved !== selectedTargetId) {
      setSelectedTargetId(resolved);
    }
    sceneRef.current?.setTargetHighlights(validTargetIds, resolved);
  }, [validTargetIds, selectedTargetId]);

  const currentPreview: ActionPreview | null = useMemo(() => {
    if (!battleState || animating || dialoguePhase !== null) return null;
    if (pendingUltUnitId) {
      return previewAction(battleState, {
        type: 'QUEUE_ULTIMATE',
        actorId: pendingUltUnitId,
        targetId: selectedTargetId ?? undefined,
      });
    }
    if (!canControlNormalTurn || !activeUnit) return null;
    const type =
      selectedAction === 'basic'
        ? 'BASIC'
        : selectedAction === 'skill'
          ? 'SKILL'
          : 'GUARD';
    return previewAction(battleState, {
      type,
      actorId: activeUnit.unitId,
      targetId: selectedTargetId ?? undefined,
      push: type === 'SKILL' ? pushArmed : undefined,
    });
  }, [
    battleState,
    animating,
    dialoguePhase,
    pendingUltUnitId,
    canControlNormalTurn,
    activeUnit,
    selectedAction,
    pushArmed,
    selectedTargetId,
  ]);

  const previewTargetMap = useMemo(() => {
    const map = new Map<string, ActionPreview['targets'][number]>();
    if (currentPreview?.valid) {
      for (const t of currentPreview.targets) {
        map.set(t.targetId, t);
      }
    }
    return map;
  }, [currentPreview]);

  // Apply anti-occlusion interactive camera when not in cutscene or animating
  useEffect(() => {
    if (!sceneRef.current || !battleState || animating || dialoguePhase !== null) return;
    if (battleState.phase === 'finished') {
      sceneRef.current.cameraRig.setOverview();
      return;
    }
    const previewActor = pendingUltUnitId
      ? battleState.units.find((u) => u.unitId === pendingUltUnitId) ?? activeUnit
      : activeUnit;
    if (!previewActor) return;
    const targetUnit = selectedTargetId
      ? battleState.units.find((u) => u.unitId === selectedTargetId)
      : undefined;
    const isFriendlyAction =
      selectedAction === 'guard' ||
      Boolean(targetUnit && targetUnit.team === previewActor.team);

    sceneRef.current.applyInteractiveCamera({
      overviewForced: overviewCamera,
      activeUnitId: previewActor.unitId,
      activeTeam: previewActor.team,
      selectedTargetId,
      isFriendlyAction,
    });
  }, [
    battleState,
    activeUnit,
    pendingUltUnitId,
    selectedAction,
    selectedTargetId,
    overviewCamera,
    animating,
    dialoguePhase,
  ]);

  const executeCurrentAction = useCallback(() => {
    if (!battleState || animating || dialoguePhase !== null) return;

    if (pendingUltUnitId) {
      const targetId =
        selectedTargetId && validTargetIds.includes(selectedTargetId)
          ? selectedTargetId
          : validTargetIds[0];
      setPendingUltUnitId(null);
      void coordinatorRef.current?.submitCommand({
        type: 'QUEUE_ULTIMATE',
        actorId: pendingUltUnitId,
        targetId,
      });
      return;
    }

    if (!canControlNormalTurn || !activeUnit) return;
    if (currentPreview && !currentPreview.valid) {
      soundEngine.playUiError();
      return;
    }

    if (selectedAction === 'skill') soundEngine.playSpBeadClack(false);
    else if (selectedAction === 'basic') soundEngine.playSpBeadClack(true);
    else soundEngine.playAxiomClick();

    const type =
      selectedAction === 'basic'
        ? 'BASIC'
        : selectedAction === 'skill'
          ? 'SKILL'
          : 'GUARD';
    void coordinatorRef.current?.submitCommand({
      type,
      actorId: activeUnit.unitId,
      targetId: selectedTargetId ?? undefined,
      push: type === 'SKILL' ? pushArmed : undefined,
    });
  }, [
    battleState,
    animating,
    dialoguePhase,
    pendingUltUnitId,
    selectedTargetId,
    validTargetIds,
    canControlNormalTurn,
    activeUnit,
    currentPreview,
    selectedAction,
    pushArmed,
  ]);

  canDirectTapRef.current = Boolean(
    dialoguePhase === null &&
      !animating &&
      (pendingUltUnitId || (canControlNormalTurn && (!currentPreview || currentPreview.valid))),
  );
  executeActionRef.current = executeCurrentAction;

  // Keyboard shortcuts (1/Q = Basic, 2/E = Skill, 3/G = Guard, Space/Enter = Execute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (dialoguePhase !== null) return;
      const key = e.key.toLowerCase();
      if (key === '1' || key === 'q') {
        if (!pendingUltUnitId && selectedAction === 'basic' && canControlNormalTurn) {
          executeCurrentAction();
        } else {
          setPendingUltUnitId(null);
          setSelectedAction('basic');
        }
      } else if (key === '2' || key === 'e') {
        if (!pendingUltUnitId && selectedAction === 'skill' && canControlNormalTurn) {
          executeCurrentAction();
        } else {
          setPendingUltUnitId(null);
          setSelectedAction('skill');
        }
      } else if (key === '3' || key === 'g') {
        if (!pendingUltUnitId && selectedAction === 'guard' && canControlNormalTurn) {
          executeCurrentAction();
        } else {
          setPendingUltUnitId(null);
          setSelectedAction('guard');
        }
      } else if (e.key === 'Escape') {
        if (inspectedUnitId) setInspectedUnitId(null);
        else if (pendingUltUnitId) setPendingUltUnitId(null);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (battleState?.phase === 'awaiting_action' || pendingUltUnitId) {
          e.preventDefault();
          executeCurrentAction();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    dialoguePhase,
    inspectedUnitId,
    pendingUltUnitId,
    selectedAction,
    canControlNormalTurn,
    battleState?.phase,
    executeCurrentAction,
  ]);

  const handleActionButtonPress = (kind: Exclude<ActionKind, 'ultimate'>) => {
    if (!canControlNormalTurn) return;
    setPendingUltUnitId(null);
    if (selectedAction === kind) {
      executeCurrentAction();
    } else {
      if (activeUnit?.faction === 'axiom') soundEngine.playAxiomClick();
      else soundEngine.playRiteClick();
      setSelectedAction(kind);
    }
  };

  const handleTriggerUltimate = (unitId: string) => {
    if (!battleState || animating || dialoguePhase !== null) return;
    if (pendingUltUnitId === unitId) {
      setPendingUltUnitId(null);
      return;
    }
    const unit = battleState.units.find((u) => u.unitId === unitId);
    if (!unit) return;
    const ultSkill = getEffectiveSkill(unit, 'ultimate', battleState.teams[unit.team]);
    if (unit.faction === 'axiom') soundEngine.playAxiomClick();
    else soundEngine.playRiteClick();

    if (
      ultSkill.scope === 'all_enemies' ||
      ultSkill.scope === 'all_allies' ||
      ultSkill.scope === 'self'
    ) {
      setPendingUltUnitId(null);
      void coordinatorRef.current?.submitCommand({
        type: 'QUEUE_ULTIMATE',
        actorId: unitId,
      });
      return;
    }

    setPendingUltUnitId(unitId);
    const valid = getValidTargetIds(battleState, unitId, 'ultimate');
    if (valid.length > 0) setSelectedTargetId(valid[0]);
  };

  const handlePickSurge = (surgeId: SurgeCardId) => {
    void coordinatorRef.current?.submitCommand({
      type: 'PICK_SURGE',
      team: 'teamA',
      surgeId,
    });
  };

  const handlePassInterrupt = () => {
    if (!battleState?.interruptWindowTeam) return;
    soundEngine.playAxiomClick();
    setPendingUltUnitId(null);
    void coordinatorRef.current?.submitCommand({
      type: 'PASS_INTERRUPT',
      team: battleState.interruptWindowTeam,
    });
  };

  const handleCutsceneComplete = useCallback(() => {
    const phase = dialoguePhase;
    setDialoguePhase(null);
    directorRef.current?.end();
    if (phase === 'pre') {
      coordinatorRef.current?.setPausedForCutscene(false);
    } else if (phase === 'post') {
      setPostDialogueDone(true);
    }
  }, [dialoguePhase]);

  const orderedLiving = useMemo(
    () =>
      battleState
        ? getOrderedLivingUnits(battleState.units, battleState.initiativeSide)
        : [],
    [battleState],
  );

  const controlledSquad = useMemo(
    () => (battleState ? battleState.units.filter((u) => u.team === controlledTeam) : []),
    [battleState, controlledTeam],
  );

  const inspectedUnit = useMemo(
    () =>
      inspectedUnitId && battleState
        ? battleState.units.find((u) => u.unitId === inspectedUnitId) ?? null
        : null,
    [inspectedUnitId, battleState],
  );

  const activeTeamState = battleState ? battleState.teams[controlledTeam] : null;
  const previewActor = pendingUltUnitId
    ? battleState?.units.find((u) => u.unitId === pendingUltUnitId) ?? activeUnit
    : activeUnit;
  const selectedTargetUnit = selectedTargetId
    ? battleState?.units.find((u) => u.unitId === selectedTargetId) ?? null
    : null;

  const activeSkillName = useMemo(() => {
    if (!previewActor || !battleState) return '';
    if (pendingUltUnitId) {
      return getEffectiveSkill(previewActor, 'ultimate', battleState.teams[previewActor.team]).name;
    }
    if (selectedAction === 'guard') return 'Guard Stance';
    return getEffectiveSkill(previewActor, selectedAction, battleState.teams[previewActor.team]).name;
  }, [previewActor, battleState, pendingUltUnitId, selectedAction]);

  const activeUnitIsAxiom = (activeUnit?.faction ?? 'axiom') === 'axiom';
  const skillHardLocked =
    !activeUnit ||
    !battleState ||
    hasStatus(activeUnit, 'seal') ||
    hasStatus(activeUnit, 'backlash_lock');
  const skillBlocked = skillHardLocked || (!pushArmed && (activeTeamState?.sp ?? 0) < 1);

  const activeBoss = useMemo(
    () =>
      battleState?.units.find(
        (u) =>
          u.alive &&
          u.team === 'teamB' &&
          (u.combatantKind === 'boss' || u.characterId.startsWith('boss_')),
      ) ?? null,
    [battleState],
  );

  const selectedEnemyAnchor =
    selectedTargetUnit && selectedTargetUnit.alive && selectedTargetUnit.team === 'teamB'
      ? anchors[selectedTargetUnit.unitId]
      : undefined;
  const selectedTargetPreview = selectedTargetUnit
    ? previewTargetMap.get(selectedTargetUnit.unitId)
    : undefined;
  const showReticleStamp = Boolean(
    selectedTargetUnit && selectedEnemyAnchor?.visible && currentPreview?.valid && selectedTargetPreview,
  );

  const spCurrent = activeTeamState?.sp ?? 0;
  const spMax = activeTeamState?.maxSp ?? 5;
  const spDeltaPreview = currentPreview?.valid ? currentPreview.spDelta : 0;

  const showResultModal =
    battleState?.phase === 'finished' &&
    dialoguePhase === null &&
    (battleState.winner !== 'teamA' ||
      !stageDialogue ||
      stageDialogue.postBattle.length === 0 ||
      postDialogueDone);

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Full-Bleed Three.js C1 Arena Canvas (with 2-frame Anime Impact Frame filter for Kaelen Ultimate!) */}
      <div
        ref={mountRef}
        className="absolute inset-0 z-0"
        style={{
          filter:
            kaelenOverlay && kaelenOverlay.impactFrameAlpha > 0.05 && !settings.reducedFx
              ? `contrast(2.6) saturate(0.15) invert(${kaelenOverlay.impactFrameAlpha > 0.45 ? 1 : 0})`
              : 'none',
        }}
      />

      {/* Soft Frameless Edge Legibility Scrims (hidden cleanly during Kaelen cinematic Ultimate!) */}
      {battleState && dialoguePhase === null && !(kaelenOverlay?.active && kaelenOverlay.actionKind === 'ultimate') && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <div className="hud-scrim-bottom absolute inset-x-0 bottom-0 h-[24%]" />
          <div className="hud-scrim-left absolute inset-y-0 left-0 w-[132px] lg:w-[168px]" />
          <div className="hud-scrim-top absolute inset-x-0 top-0 h-[14%]" />
        </div>
      )}

      {/* 3D World-Space Enemy Bars (hidden cleanly during Kaelen cinematic Ultimate!) */}
      {battleState && dialoguePhase === null && !(kaelenOverlay?.active && kaelenOverlay.actionKind === 'ultimate') && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {battleState.units
            .filter((u) => u.alive && u.team === 'teamB' && u.unitId !== activeBoss?.unitId)
            .map((enemy) => {
              const anchor = anchors[enemy.unitId];
              if (!anchor || !anchor.visible) return null;

              const tPrev = previewTargetMap.get(enemy.unitId);
              const hpRatio = enemy.maxHp > 0 ? Math.max(0, Math.min(1, enemy.hp / enemy.maxHp)) : 0;
              const hpDamageEst = tPrev
                ? Math.max(0, tPrev.estimatedDamage - tPrev.shieldDamage)
                : 0;
              const ghostWidthPct =
                enemy.maxHp > 0
                  ? Math.min(hpRatio * 100, (hpDamageEst / enemy.maxHp) * 100)
                  : 0;
              const remainingAfterHitPct = Math.max(0, hpRatio * 100 - ghostWidthPct);
              const shieldRatio =
                enemy.maxHp > 0 ? Math.min(1, enemy.shield / enemy.maxHp) : 0;
              const channelStatus = enemy.statuses.find((s) => s.kind === 'channeling');

              return (
                <div
                  key={`bar-${enemy.unitId}`}
                  className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1"
                  style={{
                    left: `${Math.round(anchor.x)}px`,
                    top: `${Math.round(Math.max(56, anchor.headY - 6))}px`,
                  }}
                >
                  {/* Channeling Break Telegraph ONLY when enemy is actively channeling */}
                  {channelStatus?.channelBreakCondition && (
                    <div
                      className="flex items-center gap-1.5 px-2.5 py-0.5 font-bold uppercase tracking-wide"
                      style={{
                        fontSize: 'clamp(13px, 1.5vh, 14px)',
                        backgroundColor: PALETTE.semantic.channelWarn,
                        color: PALETTE.crossphase.white,
                        transform: 'skewX(-8deg)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span className="inline-flex items-center gap-1" style={{ transform: 'skewX(8deg)' }}>
                        <BreakIcon size={14} color={PALETTE.crossphase.white} />
                        <span>{CHANNEL_BREAK_PLAIN[channelStatus.channelBreakCondition]}</span>
                      </span>
                    </div>
                  )}

                  {/* Sleek Frameless HP Bar + Domain Icon (zero dark name box!) */}
                  <div className="flex items-center gap-1">
                    <span
                      className="inline-flex items-center justify-center shrink-0"
                      style={{ filter: 'drop-shadow(0 1px 3px rgba(10, 9, 18, 0.95))' }}
                    >
                      <DomainIcon
                        domain={enemy.domain}
                        size={14}
                        color={DOMAIN_META[enemy.domain].color}
                      />
                    </span>

                    <div
                      className="relative h-[6px] lg:h-[7px] w-[68px] lg:w-[94px] overflow-hidden"
                      style={{
                        backgroundColor: 'rgba(14, 13, 22, 0.84)',
                        boxShadow: '0 1px 4px rgba(10, 9, 18, 0.78)',
                        borderRadius: '1px',
                      }}
                    >
                      <div
                        className="absolute inset-y-0 left-0 transition-[width] duration-200"
                        style={{
                          width: `${remainingAfterHitPct}%`,
                          backgroundColor:
                            hpRatio > 0.5
                              ? PALETTE.semantic.hpSafe
                              : hpRatio > 0.25
                                ? PALETTE.semantic.hpCaution
                                : PALETTE.semantic.hpDanger,
                        }}
                      />
                      {ghostWidthPct > 0.4 && (
                        <div
                          className="animate-ghost-hp absolute inset-y-0"
                          style={{
                            left: `${remainingAfterHitPct}%`,
                            width: `${ghostWidthPct}%`,
                            backgroundColor: PALETTE.semantic.hpGhost,
                          }}
                        />
                      )}
                      {shieldRatio > 0 && (
                        <div
                          className="absolute inset-x-0 top-0 h-[2px]"
                          style={{
                            width: `${Math.round(shieldRatio * 100)}%`,
                            backgroundColor:
                              enemy.faction === 'axiom'
                                ? PALETTE.semantic.shieldAxiom
                                : PALETTE.semantic.shieldRite,
                          }}
                        />
                      )}
                    </div>

                    {settings.showCombatNumbers && (
                      <span
                        className="hud-text-shadow font-mono-num font-semibold"
                        style={{
                          fontSize: 'clamp(13px, 1.5vh, 14px)',
                          color: PALETTE.crossphase.white,
                        }}
                      >
                        {enemy.hp}
                      </span>
                    )}
                  </div>

                  {/* Stagger Gauge bar directly under HP when staggerMax > 0 */}
                  {enemy.staggerMax > 0 && (
                    <div
                      className="h-[3px] w-[68px] lg:w-[94px] overflow-hidden"
                      style={{
                        backgroundColor: 'rgba(14, 13, 22, 0.78)',
                        borderRadius: '1px',
                      }}
                      title={`Stagger ${enemy.stagger}/${enemy.staggerMax}`}
                    >
                      <div
                        className="h-full transition-[width] duration-200"
                        style={{
                          width: `${Math.round((enemy.stagger / enemy.staggerMax) * 100)}%`,
                          backgroundColor: PALETTE.rite.bronzeLight,
                        }}
                      />
                    </div>
                  )}

                  {/* Vector Lock Theme Reveal: shows AI plannedIntent when >= 1 Vector Lock stack is active */}
                  {hasStatus(enemy, 'vector_lock') && enemy.plannedIntent && (
                    <div
                      className="px-2 py-0.5 font-semibold whitespace-nowrap"
                      style={{
                        fontSize: '11px',
                        backgroundColor: 'rgba(18, 42, 46, 0.88)',
                        color: PALETTE.semantic.shieldAxiom,
                        borderLeft: `2px solid ${PALETTE.axiom.tealLight}`,
                      }}
                    >
                      {enemy.plannedIntent.skillName}
                      {enemy.plannedIntent.targetId
                        ? ` -> ${getShortName(
                            battleState.units.find((u) => u.unitId === enemy.plannedIntent?.targetId)
                              ?.characterId ?? '',
                            battleState.units.find((u) => u.unitId === enemy.plannedIntent?.targetId)
                              ?.name ?? 'Target',
                          )}`
                        : ''}
                    </div>
                  )}

                  {/* Minimal Compact Status Icons */}
                  {enemy.statuses.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1">
                      {enemy.statuses.slice(0, 4).map((st, idx) => (
                        <StatusPill key={`${st.kind}-${idx}`} status={st} compact />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

          {/* 3D Chest-Projected Dual-Dialect Targeting Reticle + P5 Slanted Graphic Stamps */}
          {selectedTargetUnit && selectedEnemyAnchor?.visible && (canControlNormalTurn || Boolean(pendingUltUnitId)) && (
            <div
              key={`reticle-${selectedTargetUnit.unitId}`}
              className="animate-reticle-lock absolute z-15"
              style={{
                left: `${Math.round(selectedEnemyAnchor.x)}px`,
                top: `${Math.round(selectedEnemyAnchor.y)}px`,
              }}
            >
              <div
                className="relative w-[62px] h-[62px] lg:w-[82px] lg:h-[82px] flex items-center justify-center"
                style={{ filter: 'drop-shadow(0 0 4px rgba(14, 13, 22, 0.92))' }}
              >
                <TargetingReticleSvg
                  faction={previewActor?.faction ?? 'axiom'}
                  size={82}
                  className="w-full h-full"
                />

                {/* P5-Style Sharp Tilted Stamps anchored cleanly to upper-right reticle shoulder */}
                {showReticleStamp && selectedTargetPreview && (
                  <div className="absolute left-[82%] -top-2 flex flex-col items-start gap-1">
                    {selectedTargetPreview.domainRelation !== 'neutral' && (
                      <span
                        className="animate-p5-stamp inline-block px-2 py-0.5 font-bold uppercase tracking-wider whitespace-nowrap"
                        style={{
                          fontSize: 'clamp(13px, 1.5vh, 14px)',
                          lineHeight: 1.15,
                          backgroundColor:
                            selectedTargetPreview.domainRelation === 'advantage'
                              ? PALETTE.axiom.teal
                              : PALETTE.rite.oxbloodBright,
                          color: PALETTE.crossphase.white,
                          borderLeft: `3px solid ${
                            selectedTargetPreview.domainRelation === 'advantage'
                              ? PALETTE.semantic.shieldAxiom
                              : PALETTE.rite.bronzeLight
                          }`,
                          boxShadow: '0 3px 10px rgba(10, 9, 18, 0.72)',
                        }}
                      >
                        {selectedTargetPreview.domainRelation === 'advantage' ? 'STRONG' : 'WEAK'}
                      </span>
                    )}

                    {selectedTargetPreview.triggersReaction && (
                      <span
                        className="animate-p5-stamp inline-block px-2 py-0.5 font-bold uppercase tracking-wider whitespace-nowrap"
                        style={{
                          fontSize: 'clamp(13px, 1.5vh, 14px)',
                          lineHeight: 1.15,
                          backgroundColor: PALETTE.crossphase.seam,
                          color: PALETTE.rite.inkDeep,
                          borderLeft: `3px solid ${
                            selectedTargetPreview.triggersReaction === 'crossphase_fracture'
                              ? PALETTE.axiom.teal
                              : PALETTE.rite.oxblood
                          }`,
                          boxShadow: '0 3px 12px rgba(10, 9, 18, 0.78)',
                        }}
                      >
                        {selectedTargetPreview.triggersReaction === 'crossphase_fracture'
                          ? 'CROSSPHASE: FRACTURE'
                          : 'CROSSPHASE: COLLAPSE'}
                      </span>
                    )}

                    {selectedTargetPreview.willConsumeMark && (
                      <span
                        className="animate-p5-stamp inline-block px-2 py-0.5 font-semibold whitespace-nowrap"
                        style={{
                          fontSize: '12px',
                          lineHeight: 1.15,
                          backgroundColor: 'rgba(20, 19, 30, 0.88)',
                          color: PALETTE.crossphase.seam,
                          borderLeft: `3px solid ${PALETTE.crossphase.seam}`,
                        }}
                      >
                        Tanda akan terpakai
                      </span>
                    )}

                    {selectedTargetPreview.willBreakSeamShell && (
                      <span
                        className="animate-p5-stamp inline-block px-2 py-0.5 font-bold uppercase whitespace-nowrap"
                        style={{
                          fontSize: '12px',
                          lineHeight: 1.15,
                          backgroundColor: PALETTE.crossphase.seamDeep,
                          color: PALETTE.crossphase.white,
                          borderLeft: `3px solid ${PALETTE.crossphase.seam}`,
                        }}
                      >
                        PECAH CANGKANG CELAH
                      </span>
                    )}

                    {selectedTargetPreview.willBreakChannel && (
                      <span
                        className="animate-p5-stamp inline-flex items-center gap-1 px-2 py-0.5 font-bold uppercase tracking-wider whitespace-nowrap"
                        style={{
                          fontSize: 'clamp(13px, 1.5vh, 14px)',
                          lineHeight: 1.15,
                          backgroundColor: PALETTE.semantic.channelWarn,
                          color: PALETTE.crossphase.white,
                          borderLeft: `3px solid ${PALETTE.rite.bronzeLight}`,
                          boxShadow: '0 3px 10px rgba(10, 9, 18, 0.75)',
                        }}
                      >
                        <BreakIcon size={13} color={PALETTE.crossphase.white} />
                        <span>BREAK</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Dual-Dialect Floating Combat Damage & Status Callouts */}
          {callouts.map((c) => {
            const anchor = anchors[c.unitId];
            if (!anchor || !anchor.visible) return null;
            const unit = battleState.units.find((u) => u.unitId === c.unitId);
            const isRiteHit = unit?.faction === 'rite';

            const color =
              c.tone === 'heal'
                ? PALETTE.semantic.heal
                : c.tone === 'shield'
                  ? PALETTE.semantic.shieldAxiom
                  : c.tone === 'reaction'
                    ? PALETTE.crossphase.seam
                    : c.tone === 'crit'
                      ? PALETTE.rite.bronzeLight
                      : c.tone === 'true'
                        ? PALETTE.rite.oxbloodBright
                        : PALETTE.crossphase.white;

            return (
              <div
                key={c.id}
                className={`animate-float-damage absolute font-bold ${
                  c.tone === 'reaction' || isRiteHit ? 'font-display' : 'font-mono-num'
                }`}
                style={{
                  left: `${Math.round(anchor.x + (c.offsetX ?? 0))}px`,
                  top: `${Math.round(anchor.y - 26 + (c.offsetY ?? 0))}px`,
                  fontSize: c.tone === 'crit' || c.tone === 'reaction' ? '22px' : '18px',
                  color,
                  textShadow: '0 2px 8px rgba(14, 13, 22, 0.92)',
                  whiteSpace: 'nowrap',
                }}
              >
                {c.text}
              </div>
            );
          })}
        </div>
      )}

      {/* First-Time Cross-Phase Reaction Slash Banner (P5-style angled slash, zero heavy box) */}
      {reactionBanner && dialoguePhase === null && (
        <div
          className="animate-reaction-banner pointer-events-none fixed top-20 left-1/2 z-30 px-7 py-2.5 text-center"
          style={{
            background:
              'linear-gradient(90deg, rgba(20, 19, 30, 0) 0%, rgba(27, 24, 48, 0.92) 16%, rgba(27, 24, 48, 0.92) 84%, rgba(20, 19, 30, 0) 100%)',
            borderTop: `2px solid ${PALETTE.crossphase.seam}`,
            borderBottom: `2px solid ${PALETTE.crossphase.seam}`,
            maxWidth: 'min(540px, 88vw)',
          }}
        >
          <div className="font-display tracking-wider" style={{ fontSize: '21px', color: PALETTE.crossphase.seam }}>
            {reactionBanner.title}
          </div>
          {reactionBanner.detail && (
            <p className="mt-0.5 hud-text-shadow" style={{ fontSize: '14px', color: PALETTE.crossphase.white }}>
              {reactionBanner.detail}
            </p>
          )}
        </div>
      )}

      {/* Combat Tactical Bark Ribbon (Frameless left-slashed whisper, REQ-CUT-007) */}
      {midBattleBark && dialoguePhase === null && (
        <div
          className="pointer-events-none fixed top-16 right-4 lg:right-6 z-25 max-w-sm px-4 py-2"
          style={{
            background:
              'linear-gradient(90deg, rgba(20, 19, 30, 0.84) 0%, rgba(20, 19, 30, 0.45) 100%)',
            borderLeft: `3px solid ${PALETTE.rite.bronzeLight}`,
          }}
        >
          <div className="font-display hud-text-shadow" style={{ fontSize: '14px', color: PALETTE.rite.bronzeLight }}>
            {getShortName(midBattleBark.speakerId, midBattleBark.speakerName)}
          </div>
          <p className="mt-0.5 leading-snug hud-text-shadow" style={{ fontSize: '14px', color: PALETTE.crossphase.white }}>
            {midBattleBark.text}
          </p>
        </div>
      )}

      {/* Non-Blocking Staged Tutorial T0 Strip (Stage 1 -> Stage 2 -> Stage 3) */}
      {activeTutorialHint &&
        dialoguePhase === null &&
        !midBattleBark &&
        !reactionBanner &&
        !(kaelenOverlay?.active && kaelenOverlay.actionKind === 'ultimate') && (
          <aside
            aria-label={settings.language === 'en' ? 'Tactical Hint' : 'Panduan Taktis'}
            className="pointer-events-auto fixed top-16 right-4 lg:right-6 z-25 max-w-[340px] px-4 py-2.5"
            style={{
              backgroundColor: 'rgba(20, 19, 30, 0.90)',
              borderLeft: `3px solid ${
                activeTutorialHint.accent === 'axiom'
                  ? PALETTE.axiom.tealLight
                  : activeTutorialHint.accent === 'rite'
                    ? PALETTE.rite.bronzeLight
                    : PALETTE.crossphase.seam
              }`,
              boxShadow: '0 6px 18px rgba(10, 9, 18, 0.55)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div
                className="font-display tracking-wide"
                style={{
                  fontSize: '14px',
                  color:
                    activeTutorialHint.accent === 'axiom'
                      ? PALETTE.axiom.tealLight
                      : activeTutorialHint.accent === 'rite'
                        ? PALETTE.rite.bronzeLight
                        : PALETTE.crossphase.seam,
                }}
              >
                {settings.language === 'en'
                  ? activeTutorialHint.titleEn
                  : activeTutorialHint.titleId}
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  onMarkTutorialSeen?.(activeTutorialHint.id);
                }}
                className="shrink-0 px-2 py-0.5 font-semibold uppercase tracking-wider transition-opacity opacity-80 hover:opacity-100"
                style={{
                  fontSize: '12px',
                  minHeight: '28px',
                  color: PALETTE.crossphase.white,
                  border: `1px solid ${PALETTE.axiom.hairline}`,
                }}
              >
                {settings.language === 'en' ? 'Got it' : 'Mengerti'}
              </button>
            </div>
            <p
              className="mt-1 leading-snug"
              style={{ fontSize: '13px', color: PALETTE.crossphase.white }}
            >
              {settings.language === 'en'
                ? activeTutorialHint.bodyEn
                : activeTutorialHint.bodyId}
            </p>
          </aside>
        )}

      {/* Frameless HSR-Primary + P5-Accents Battle HUD (hidden cleanly during cutscenes & Kaelen Ultimate!) */}
      {battleState && dialoguePhase === null && !(kaelenOverlay?.active && kaelenOverlay.actionKind === 'ultimate') && (
        <div className="pointer-events-none fixed inset-0 z-20">
          {/* Edge-Docked Vertical Left Turn Ribbon (HSR Style, flush to left=0) */}
          <div className="pointer-events-auto absolute left-0 top-2.5 lg:top-5">
            <ActionBar
              orderedUnits={orderedLiving}
              activeUnitId={battleState.activeUnitId}
              timelineGhosts={currentPreview?.timelineGhosts}
              showCombatNumbers={settings.showCombatNumbers}
              onInspectUnit={(id) => setInspectedUnitId(id)}
            />
          </div>

          {/* Top-Center Slot: Cinematic Boss HP Bar (when Boss alive) + Angled P5 Action & Target Ribbon */}
          <div className="pointer-events-none absolute top-2 lg:top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[66vw]">
            {activeBoss && (() => {
              const bossPrev = previewTargetMap.get(activeBoss.unitId);
              const bossHpRatio =
                activeBoss.maxHp > 0 ? Math.max(0, Math.min(1, activeBoss.hp / activeBoss.maxHp)) : 0;
              const bossDmgEst = bossPrev
                ? Math.max(0, bossPrev.estimatedDamage - bossPrev.shieldDamage)
                : 0;
              const bossGhostPct =
                activeBoss.maxHp > 0
                  ? Math.min(bossHpRatio * 100, (bossDmgEst / activeBoss.maxHp) * 100)
                  : 0;
              const bossRemainPct = Math.max(0, bossHpRatio * 100 - bossGhostPct);
              const bossShieldRatio =
                activeBoss.maxHp > 0 ? Math.min(1, activeBoss.shield / activeBoss.maxHp) : 0;
              const bossChan = activeBoss.statuses.find((s) => s.kind === 'channeling');

              return (
                <div className="w-[min(460px,54vw)] flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <DomainIcon
                        domain={activeBoss.domain}
                        size={15}
                        color={DOMAIN_META[activeBoss.domain].color}
                      />
                      <span
                        className="font-display hud-text-shadow truncate"
                        style={{ fontSize: 'clamp(14px, 1.8vh, 17px)', color: PALETTE.crossphase.white }}
                      >
                        {activeBoss.name}
                      </span>
                    </div>
                    {settings.showCombatNumbers && (
                      <span
                        className="font-mono-num hud-text-shadow font-semibold shrink-0"
                        style={{ fontSize: '14px', color: PALETTE.rite.bronzeLight }}
                      >
                        {activeBoss.hp} / {activeBoss.maxHp}
                      </span>
                    )}
                  </div>

                  <div
                    className="relative h-[8px] w-full overflow-hidden"
                    style={{
                      backgroundColor: 'rgba(14, 13, 22, 0.85)',
                      boxShadow: '0 2px 8px rgba(10, 9, 18, 0.72)',
                    }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 transition-[width] duration-250"
                      style={{
                        width: `${bossRemainPct}%`,
                        backgroundColor: PALETTE.rite.oxbloodBright,
                      }}
                    />
                    {bossGhostPct > 0.4 && (
                      <div
                        className="animate-ghost-hp absolute inset-y-0"
                        style={{
                          left: `${bossRemainPct}%`,
                          width: `${bossGhostPct}%`,
                          backgroundColor: PALETTE.semantic.hpGhost,
                        }}
                      />
                    )}
                    {bossShieldRatio > 0 && (
                      <div
                        className="absolute inset-x-0 top-0 h-[2.5px]"
                        style={{
                          width: `${Math.round(bossShieldRatio * 100)}%`,
                          backgroundColor: PALETTE.semantic.shieldRite,
                        }}
                      />
                    )}
                  </div>

                  {bossChan?.channelBreakCondition && (
                    <div className="flex items-center justify-center gap-1.5">
                      <BreakIcon size={14} color={PALETTE.rite.bronzeLight} />
                      <span
                        className="hud-text-shadow font-bold uppercase tracking-wider"
                        style={{
                          fontSize: 'clamp(13px, 1.5vh, 14px)',
                          color: PALETTE.rite.bronzeLight,
                        }}
                      >
                        {CHANNEL_BREAK_PLAIN[bossChan.channelBreakCondition]}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Angled P5 Action & Target Ribbon (or Interrupt Window Pass) */}
            {(currentPreview || isInterruptWindow) && (
              <div className="pointer-events-auto flex items-center gap-3">
                {isInterruptWindow && !pendingUltUnitId ? (
                  <div
                    className="inline-flex items-center gap-3 px-4 py-1.5"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(27, 24, 48, 0.90) 0%, rgba(27, 24, 48, 0.68) 100%)',
                      borderLeft: `3px solid ${PALETTE.crossphase.seam}`,
                    }}
                  >
                    <span className="font-display hud-text-shadow" style={{ fontSize: '15px' }}>
                      Ultimate Interrupt Window
                    </span>
                    <button
                      type="button"
                      onClick={handlePassInterrupt}
                      className="tap-target px-4 py-1.5 font-semibold"
                      style={{
                        fontSize: '14px',
                        backgroundColor: PALETTE.axiom.porcelain,
                        color: PALETTE.axiom.graphite,
                        borderRadius: '2px',
                      }}
                    >
                      Continue
                    </button>
                  </div>
                ) : (
                  <TacticalPreviewBar
                    preview={currentPreview}
                    actor={previewActor}
                    target={selectedTargetUnit}
                    skillName={activeSkillName}
                    isUltimateArmed={Boolean(pendingUltUnitId)}
                    showCombatNumbers={settings.showCombatNumbers}
                    showInlineStamp={!showReticleStamp}
                  />
                )}

                {battleState.surviveTurns && (
                  <span
                    className="hud-text-shadow font-semibold uppercase tracking-wider shrink-0 px-2 py-0.5"
                    style={{
                      fontSize: '13px',
                      backgroundColor: 'rgba(20, 19, 30, 0.78)',
                      color: PALETTE.rite.bronzeLight,
                      borderLeft: `2px solid ${PALETTE.rite.bronzeLight}`,
                    }}
                  >
                    Bertahan {battleState.playerTurnsElapsed}/{battleState.surviveTurns}
                  </span>
                )}

                {battleState.totalWaves > 1 && (
                  <span
                    className="hidden md:inline hud-text-shadow font-semibold uppercase tracking-wider shrink-0"
                    style={{ fontSize: '14px', color: PALETTE.crossphase.seam }}
                  >
                    Wave {battleState.waveIndex + 1}/{battleState.totalWaves}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Top-Right Borderless Utility Icon Strip (Zero Boxes, >= 44x44px hit targets) */}
          <div className="pointer-events-auto absolute right-2 lg:right-5 top-1.5 lg:top-3.5 flex items-center gap-1 lg:gap-2">
            {!isLocalMode && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  onUpdateSettings({ autoBattle: !settings.autoBattle });
                }}
                className="tap-target hud-text-shadow inline-flex items-center justify-center px-2.5 font-semibold transition-opacity hover:opacity-100"
                style={{
                  fontSize: '14px',
                  color: settings.autoBattle ? PALETTE.axiom.tealLight : PALETTE.crossphase.white,
                  opacity: settings.autoBattle ? 1 : 0.85,
                  borderBottom: settings.autoBattle
                    ? `2px solid ${PALETTE.axiom.tealLight}`
                    : '2px solid transparent',
                }}
                aria-label="Toggle Auto-Battle"
              >
                Auto
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playAxiomClick();
                const nextSpeed: 1 | 2 | 3 =
                  settings.speedMultiplier === 1 ? 2 : settings.speedMultiplier === 2 ? 3 : 1;
                onUpdateSettings({ speedMultiplier: nextSpeed });
              }}
              className="tap-target hud-text-shadow inline-flex items-center justify-center px-3 font-mono-num font-semibold transition-opacity hover:opacity-100"
              style={{
                fontSize: '15px',
                color:
                  settings.speedMultiplier > 1
                    ? PALETTE.crossphase.seam
                    : PALETTE.crossphase.white,
                opacity: settings.speedMultiplier > 1 ? 1 : 0.88,
                borderBottom:
                  settings.speedMultiplier > 1
                    ? `2px solid ${PALETTE.crossphase.seam}`
                    : '2px solid transparent',
              }}
              aria-label="Toggle Battle Speed"
            >
              {settings.speedMultiplier}x
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playAxiomClick();
                setOverviewCamera((prev) => !prev);
              }}
              className="tap-target inline-flex items-center justify-center px-2.5 transition-opacity hover:opacity-100"
              style={{
                opacity: overviewCamera ? 1 : 0.88,
                borderBottom: overviewCamera
                  ? `2px solid ${PALETTE.crossphase.seam}`
                  : '2px solid transparent',
                filter: 'drop-shadow(0 2px 5px rgba(10, 9, 18, 0.92))',
              }}
              title={overviewCamera ? 'Switch to Over-Shoulder View' : 'Switch to Wide Overview'}
              aria-label="Toggle Camera Angle"
            >
              <CameraIcon
                size={20}
                color={overviewCamera ? PALETTE.crossphase.seam : PALETTE.crossphase.white}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playRiteClick();
                setPauseOpen(true);
              }}
              className="tap-target hud-text-shadow inline-flex items-center justify-center px-3 font-semibold transition-opacity opacity-88 hover:opacity-100"
              style={{
                fontSize: '15px',
                color: PALETTE.crossphase.white,
              }}
            >
              {t(settings.language, 'nav.pause')}
            </button>
          </div>

          {/* Bottom-Left: Frameless Floating 3D Squad Busts + Separate Circular Ultimate Orbs */}
          <div className="pointer-events-auto absolute left-2.5 lg:left-6 bottom-2 lg:bottom-5">
            <UltimateBar
              units={controlledSquad}
              activeUnitId={battleState.activeUnitId}
              queuedUltimates={battleState.interruptQueue.map((q) => q.unitId)}
              disabled={animating}
              showCombatNumbers={settings.showCombatNumbers}
              onTriggerUltimate={handleTriggerUltimate}
              onInspectUnit={(id) => setInspectedUnitId(id)}
            />
          </div>

          {/* Bottom-Right: Frameless SP Crystal Counter + Asymmetric Radial Action Orbs (HSR Style, ZERO Act Box!) */}
          <div className="pointer-events-auto absolute right-2.5 lg:right-6 bottom-2 lg:bottom-5 flex flex-col items-end gap-3.5 lg:gap-5">
            {/* Frameless Floating SP Counter (Large Numeral + 5 Sharp Faceted Diamonds, zero enclosing box) */}
            <div
              className="inline-flex items-center gap-2 pr-1"
              aria-label={`Skill Points: ${spCurrent} of ${spMax}`}
            >
              <span
                className="hud-text-shadow font-mono-num font-bold"
                style={{
                  fontSize: 'clamp(17px, 2.2vh, 22px)',
                  lineHeight: 1,
                  color:
                    spDeltaPreview < 0
                      ? PALETTE.semantic.hpGhost
                      : spDeltaPreview > 0
                        ? PALETTE.semantic.shieldAxiom
                        : PALETTE.rite.bronzeLight,
                }}
              >
                {spCurrent}
              </span>

              <div className="flex items-center gap-1 lg:gap-1.5">
                {Array.from({ length: spMax }).map((_, i) => {
                  const filled = i < spCurrent;
                  const willSpend = spDeltaPreview < 0 && i === spCurrent - 1;
                  const willGain = spDeltaPreview > 0 && i === spCurrent;
                  const state = willSpend
                    ? 'spend'
                    : willGain
                      ? 'gain'
                      : filled
                        ? 'filled'
                        : 'empty';
                  return (
                    <SpCrystalIcon
                      key={i}
                      state={state}
                      size={16}
                      className={willSpend || willGain ? 'animate-ghost-hp' : ''}
                    />
                  );
                })}
              </div>
            </div>

            {/* Asymmetric Diagonal Radial Action Orbs */}
            {pendingUltUnitId ? (
              <div className="flex items-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playRiteClick();
                    setPendingUltUnitId(null);
                  }}
                  className="tap-target hud-text-shadow flex items-center justify-center w-[56px] h-[56px] lg:w-[62px] lg:h-[62px] rounded-full font-semibold transition-transform hover:scale-105"
                  style={{
                    backgroundColor: 'rgba(20, 19, 30, 0.78)',
                    color: PALETTE.crossphase.white,
                    fontSize: 'clamp(13px, 1.5vh, 14px)',
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={executeCurrentAction}
                  className="tap-target animate-ult-orb relative flex flex-col items-center justify-center w-[78px] h-[78px] lg:w-[94px] lg:h-[94px] rounded-full font-display transition-transform hover:scale-105"
                  style={{
                    backgroundColor: PALETTE.crossphase.seamDeep,
                    color: PALETTE.crossphase.white,
                    boxShadow: `0 0 0 2.5px ${PALETTE.crossphase.seam}, 0 6px 20px rgba(10, 9, 18, 0.72)`,
                    fontSize: 'clamp(14px, 1.6vh, 15px)',
                  }}
                >
                  <UltimateCrestIcon
                    faction={previewActor?.faction ?? 'axiom'}
                    size={26}
                    color={PALETTE.crossphase.seam}
                  />
                  <span className="hud-text-shadow mt-0.5">Unleash</span>
                </button>
              </div>
            ) : (
              <div className="flex items-end gap-2 lg:gap-3">
                {/* Compact Guard Mini-Orb (tucked low-left) */}
                <button
                  type="button"
                  disabled={!canControlNormalTurn}
                  onClick={() => handleActionButtonPress('guard')}
                  title="Guard Stance (3 / G)"
                  className="tap-target relative flex flex-col items-center justify-center w-[52px] h-[52px] lg:w-[60px] lg:h-[60px] rounded-full font-semibold transition-transform duration-150"
                  style={{
                    backgroundColor:
                      selectedAction === 'guard'
                        ? PALETTE.axiom.cobalt
                        : 'rgba(18, 17, 28, 0.78)',
                    color: PALETTE.crossphase.white,
                    boxShadow:
                      selectedAction === 'guard'
                        ? `0 0 0 2px ${PALETTE.crossphase.seam}, 0 4px 14px rgba(10, 9, 18, 0.72)`
                        : '0 0 0 1.5px rgba(207, 198, 240, 0.34), 0 4px 12px rgba(10, 9, 18, 0.65)',
                    fontSize: 'clamp(13px, 1.5vh, 14px)',
                    opacity: canControlNormalTurn ? 1 : 0.42,
                    transform: selectedAction === 'guard' ? 'scale(1.07)' : 'scale(1)',
                  }}
                >
                  <GuardShieldIcon size={18} color={PALETTE.crossphase.white} />
                  <span className="hud-text-shadow leading-none mt-0.5">Guard</span>
                </button>

                {/* Secondary Basic Orb (diagonally elevated left-and-up of Skill Orb) */}
                <button
                  type="button"
                  disabled={!canControlNormalTurn}
                  onClick={() => handleActionButtonPress('basic')}
                  title="Basic Action, +1 SP (1 / Q)"
                  className="tap-target relative -translate-y-2.5 lg:-translate-y-4 flex flex-col items-center justify-center w-[64px] h-[64px] lg:w-[78px] lg:h-[78px] rounded-full font-semibold transition-transform duration-150"
                  style={{
                    backgroundColor:
                      selectedAction === 'basic'
                        ? activeUnitIsAxiom
                          ? 'rgba(233, 231, 223, 0.94)'
                          : 'rgba(39, 32, 58, 0.94)'
                        : 'rgba(18, 17, 28, 0.78)',
                    color:
                      selectedAction === 'basic' && activeUnitIsAxiom
                        ? PALETTE.axiom.graphite
                        : PALETTE.crossphase.white,
                    boxShadow:
                      selectedAction === 'basic'
                        ? `0 0 0 2.5px ${PALETTE.crossphase.seam}, 0 6px 18px rgba(10, 9, 18, 0.72)`
                        : `0 0 0 1.5px ${
                            activeUnitIsAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronze
                          }, 0 4px 14px rgba(10, 9, 18, 0.68)`,
                    fontSize: 'clamp(13px, 1.5vh, 14px)',
                    opacity: canControlNormalTurn ? 1 : 0.42,
                    transform:
                      selectedAction === 'basic'
                        ? 'translateY(-12px) scale(1.07)'
                        : undefined,
                  }}
                >
                  <BasicAttackIcon
                    size={22}
                    color={
                      selectedAction === 'basic' && activeUnitIsAxiom
                        ? PALETTE.axiom.teal
                        : PALETTE.crossphase.white
                    }
                  />
                  <span
                    className={`leading-none mt-0.5 ${
                      selectedAction === 'basic' && activeUnitIsAxiom ? '' : 'hud-text-shadow'
                    }`}
                  >
                    Basic
                  </span>
                </button>

                {/* Paksa (Push) Toggle Mini-Button beside Skill */}
                <button
                  type="button"
                  disabled={!canControlNormalTurn || skillHardLocked}
                  onClick={() => {
                    soundEngine.playRiteClick();
                    const next = !pushArmed;
                    setPushArmed(next);
                    if (next) {
                      setPendingUltUnitId(null);
                      setSelectedAction('skill');
                    }
                  }}
                  title={
                    activeUnit?.strain === 1
                      ? 'Paksa di Beban 1 memicu Hantaman Balik (-10% HP)!'
                      : 'Paksa Skill (-10% HP, +Beban 1; 0 SP tetap bisa digunakan)'
                  }
                  className="tap-target relative flex flex-col items-center justify-center px-2.5 h-[44px] rounded-full font-bold uppercase transition-transform duration-150"
                  style={{
                    backgroundColor: pushArmed
                      ? activeUnit?.strain === 1
                        ? PALETTE.semantic.hpDanger
                        : PALETTE.rite.bronze
                      : 'rgba(18, 17, 28, 0.82)',
                    color: PALETTE.crossphase.white,
                    border: `1.5px solid ${
                      pushArmed
                        ? PALETTE.crossphase.seam
                        : activeUnit?.strain === 1
                          ? PALETTE.semantic.hpDanger
                          : PALETTE.rite.bronzeLight
                    }`,
                    fontSize: '12px',
                    opacity: canControlNormalTurn && !skillHardLocked ? 1 : 0.38,
                  }}
                >
                  <span>{activeUnit?.strain === 1 ? 'Paksa!' : 'Paksa'}</span>
                </button>

                {/* Primary Skill Orb (largest lower-right HSR orb with dual-dialect outer decorative ring) */}
                <button
                  type="button"
                  disabled={!canControlNormalTurn || skillBlocked}
                  onClick={() => handleActionButtonPress('skill')}
                  title="Tactical Skill, -1 SP (2 / E)"
                  className="tap-target relative flex flex-col items-center justify-center w-[76px] h-[76px] lg:w-[92px] lg:h-[92px] rounded-full font-semibold transition-transform duration-150"
                  style={{
                    backgroundColor:
                      selectedAction === 'skill'
                        ? activeUnitIsAxiom
                          ? PALETTE.axiom.teal
                          : PALETTE.rite.oxblood
                        : 'rgba(20, 19, 30, 0.84)',
                    color: PALETTE.crossphase.white,
                    boxShadow:
                      selectedAction === 'skill'
                        ? `0 0 0 2.5px ${PALETTE.crossphase.seam}, 0 8px 22px rgba(10, 9, 18, 0.78)`
                        : `0 0 0 1.5px ${
                            activeUnitIsAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight
                          }, 0 6px 16px rgba(10, 9, 18, 0.72)`,
                    fontSize: 'clamp(14px, 1.6vh, 15px)',
                    opacity: canControlNormalTurn && !skillBlocked ? 1 : 0.38,
                    transform: selectedAction === 'skill' ? 'scale(1.07)' : 'scale(1)',
                  }}
                >
                  {/* Decorative Dual-Dialect Outer Precision / Astrolabe SVG Ring */}
                  <svg
                    viewBox="0 0 96 96"
                    className="pointer-events-none absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)]"
                    aria-hidden="true"
                  >
                    <circle
                      cx="48"
                      cy="48"
                      r="45"
                      fill="none"
                      stroke={
                        selectedAction === 'skill'
                          ? PALETTE.crossphase.seam
                          : activeUnitIsAxiom
                            ? PALETTE.axiom.tealLight
                            : PALETTE.rite.bronzeLight
                      }
                      strokeWidth="1.4"
                      strokeDasharray={activeUnitIsAxiom ? '18 10 6 10' : '24 8'}
                      opacity={selectedAction === 'skill' ? 0.92 : 0.55}
                    />
                  </svg>

                  <SkillBurstIcon
                    size={26}
                    color={
                      selectedAction === 'skill'
                        ? PALETTE.crossphase.white
                        : activeUnitIsAxiom
                          ? PALETTE.semantic.shieldAxiom
                          : PALETTE.rite.bronzeLight
                    }
                  />
                  <span className="hud-text-shadow leading-none mt-0.5">Skill</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Living 3D Cutscene Cinema Subtitle Overlay (REQ-CUT-006) */}
      {dialoguePhase !== null && stageDialogue && (
        <DialogueOverlay
          lines={dialoguePhase === 'pre' ? stageDialogue.preBattle : stageDialogue.postBattle}
          stageTitle={stageMeta ? `Stage ${stageMeta.stageNumber} - ${stageMeta.name}` : 'Operation'}
          onLineChange={(line, idx) => directorRef.current?.applyBeat(line, idx)}
          onLipSyncVowel={(vowel) => directorRef.current?.setSpeakerVowel(vowel)}
          onComplete={handleCutsceneComplete}
        />
      )}

      {/* Cumulative Total Damage Counter (counts smoothly from hit 1 to final impact) */}
      {totalDamage && dialoguePhase === null && (
        <div
          className="pointer-events-none fixed right-4 lg:right-8 top-24 z-30 px-4 py-2 text-right"
          style={{
            background:
              'linear-gradient(270deg, rgba(18, 17, 28, 0.88) 0%, rgba(18, 17, 28, 0.45) 85%, rgba(18, 17, 28, 0) 100%)',
            borderRight: `3px solid ${
              totalDamage.isCrit ? PALETTE.rite.bronzeLight : PALETTE.axiom.tealLight
            }`,
          }}
        >
          <div
            className="uppercase tracking-widest font-semibold"
            style={{ fontSize: '11px', color: PALETTE.crossphase.seam }}
          >
            {t(settings.language, 'battle.totalDamage')} ({totalDamage.hits} hit)
          </div>
          <div
            className="font-mono-num font-bold leading-none mt-0.5"
            style={{
              fontSize: totalDamage.final ? '34px' : '28px',
              color: totalDamage.isCrit ? PALETTE.rite.bronzeLight : PALETTE.crossphase.white,
              textShadow: '0 2px 10px rgba(10, 9, 18, 0.9)',
            }}
          >
            {totalDamage.total.toLocaleString()}
          </div>
        </div>
      )}

      {/* Verbatim v2.4 Kaelen 7.35s Ultimate & 2.10s Skill Cinematic Overlay */}
      <KaelenUltimateOverlay
        overlay={kaelenOverlay}
        reducedEffects={Boolean(settings.reducedFx)}
      />

      {/* Ultimate Cut-In Slash (fallback for non-Kaelen heroes) */}
      <UltimateCutInSlash cutIn={cutIn} reduceFlash={settings.reduceFlash} />

      {/* Pause Modal (Resume / Settings / Retry / Exit) */}
      {pauseOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pause Menu"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(20, 19, 30, 0.8)' }}
        >
          <div className="w-full max-w-sm surface-axiom-solid p-6 space-y-3">
            <h2 className="font-display" style={{ fontSize: '24px', color: PALETTE.axiom.graphite }}>
              {t(settings.language, 'nav.pause')}
            </h2>
            <button
              type="button"
              onClick={() => {
                soundEngine.playAxiomClick();
                setPauseOpen(false);
              }}
              className="tap-target w-full py-2.5 font-semibold"
              style={{
                backgroundColor: PALETTE.axiom.teal,
                color: PALETTE.crossphase.white,
                borderRadius: '3px',
              }}
            >
              {t(settings.language, 'nav.resume')}
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  setPauseOpen(false);
                  onOpenSettings();
                }}
                className="tap-target w-full py-2.5 font-semibold"
                style={{
                  backgroundColor: PALETTE.axiom.porcelainMuted,
                  color: PALETTE.axiom.graphite,
                  borderRadius: '3px',
                }}
              >
                {t(settings.language, 'nav.settings')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playAxiomClick();
                setPauseOpen(false);
                onRematch();
              }}
              className="tap-target w-full py-2.5 font-semibold"
              style={{
                backgroundColor: PALETTE.axiom.porcelainMuted,
                color: PALETTE.axiom.graphite,
                borderRadius: '3px',
              }}
            >
              {t(settings.language, 'nav.retry')}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playRiteClick();
                setPauseOpen(false);
                onExit();
              }}
              className="tap-target w-full py-2.5 font-semibold"
              style={{
                backgroundColor: PALETTE.rite.oxblood,
                color: PALETTE.crossphase.white,
                borderRadius: '3px',
              }}
            >
              {t(settings.language, 'nav.exit')}
            </button>
          </div>
        </div>
      )}

      {/* Mid-Battle Surge Modal */}
      {battleState?.phase === 'awaiting_surge_pick' && (
        <SurgeModal offeredSurges={battleState.offeredSurges} onPickSurge={handlePickSurge} />
      )}

      {/* Tier 2 On-Demand Inspect Drawer */}
      <InspectDrawer
        unit={inspectedUnit}
        teamResonance={inspectedUnit && battleState ? battleState.teams[inspectedUnit.team].resonance : null}
        showCombatNumbers={settings.showCombatNumbers}
        contentGate={contentGate ?? getContentGate()}
        onClose={() => setInspectedUnitId(null)}
      />

      {/* Victory / Defeat Dual-Dialect Result Sheet (Zero "//" slashes) */}
      {showResultModal && battleState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Battle Result"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(20, 19, 30, 0.82)' }}
        >
          <div className="w-full max-w-lg surface-axiom-solid p-6 space-y-5">
            <div>
              <div
                className="font-semibold uppercase tracking-wider"
                style={{
                  fontSize: '14px',
                  color:
                    battleState.winner === 'teamA'
                      ? PALETTE.axiom.teal
                      : PALETTE.semantic.hpDanger,
                }}
              >
                {battleState.winner === 'teamA' ? 'Operation Cleared' : 'Squad Defeated'}
              </div>
              <h2 className="font-display mt-1" style={{ fontSize: '30px' }}>
                {battleState.winner === 'teamA' ? 'Victory' : 'Defeat'}
              </h2>
            </div>

            {rewardSummary && battleState.winner === 'teamA' && (
              <div
                className="pt-4 space-y-2"
                style={{
                  borderTop: `1px solid ${PALETTE.axiom.hairline}`,
                  fontSize: '15px',
                }}
              >
                {rewardSummary.starsEarned !== undefined && (
                  <div className="font-semibold" style={{ color: PALETTE.rite.bronze }}>
                    Penilaian: {'★'.repeat(rewardSummary.starsEarned)}
                    {'☆'.repeat(Math.max(0, 3 - rewardSummary.starsEarned))} ({rewardSummary.starsEarned}/3)
                  </div>
                )}
                <div>
                  Shards Earned: <strong className="font-mono-num">+{rewardSummary.shardsEarned}</strong>
                  {rewardSummary.xpEarned ? ` | XP Hero: +${rewardSummary.xpEarned}` : ''}
                </div>
                {(rewardSummary.newlyUnlockedCharacterIds?.length
                  ? rewardSummary.newlyUnlockedCharacterIds
                  : rewardSummary.newlyUnlockedCharacterId
                    ? [rewardSummary.newlyUnlockedCharacterId]
                    : []
                ).map((charId) => (
                  <div key={charId}>
                    Sekutu Baru Bergabung:{' '}
                    <strong>{getCharacterById(charId).name}</strong>
                  </div>
                ))}
                {rewardSummary.earnedEmblem && (
                  <div style={{ color: PALETTE.rite.oxblood, fontWeight: 700 }}>
                    Zero-Meridian Emblem Earned
                  </div>
                )}
              </div>
            )}

            {battleState.winner !== 'teamA' && (
              <div
                className="pt-4 text-sm leading-relaxed"
                style={{
                  borderTop: `1px solid ${PALETTE.axiom.hairline}`,
                  color: PALETTE.axiom.slateMid,
                }}
              >
                <strong>Saran Taktis:</strong>{' '}
                {battleState.units.some((u) => u.team === 'teamB' && u.alive && hasStatus(u, 'seam_shell'))
                  ? 'Musuh masih membawa Cangkang Celah. Picu satu reaksi Crossphase (Axiom + Rite) untuk memecahkannya permanen.'
                  : battleState.units.some((u) => u.team === 'teamA' && u.strain === 1)
                    ? 'Gunakan Guard saat Beban aktif agar tidak terkena Hantaman Balik.'
                    : 'Manfaatkan Domain unggul dan reaksi Crossphase untuk menguras Stagger musuh.'}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-2">
              {battleState.winner === 'teamA' && onNextStage && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSeamWipe();
                    onNextStage();
                  }}
                  className="tap-target flex-1 px-5 py-3 font-display"
                  style={{
                    fontSize: '17px',
                    backgroundColor: PALETTE.axiom.teal,
                    color: PALETTE.crossphase.white,
                    borderRadius: '3px',
                  }}
                >
                  Next Stage
                </button>
              )}

              {onAdjustPrep && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playAxiomClick();
                    onAdjustPrep();
                  }}
                  className="tap-target px-4 py-3 font-semibold"
                  style={{
                    fontSize: '15px',
                    backgroundColor: PALETTE.axiom.cobalt,
                    color: PALETTE.crossphase.white,
                    borderRadius: '3px',
                  }}
                >
                  Safehouse
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  onRematch();
                }}
                className="tap-target px-4 py-3 font-semibold"
                style={{
                  fontSize: '15px',
                  backgroundColor: PALETTE.axiom.porcelainMuted,
                  color: PALETTE.axiom.graphite,
                  border: `1px solid ${PALETTE.axiom.hairline}`,
                  borderRadius: '3px',
                }}
              >
                Rematch
              </button>

              {onNewDraft && (
                <button
                  type="button"
                  onClick={onNewDraft}
                  className="tap-target px-4 py-3 font-semibold"
                  style={{
                    fontSize: '15px',
                    backgroundColor: PALETTE.rite.ink,
                    color: PALETTE.crossphase.white,
                    borderRadius: '6px',
                  }}
                >
                  New Draft
                </button>
              )}

              {onOpenCodex && (
                <button
                  type="button"
                  onClick={onOpenCodex}
                  className="tap-target px-4 py-3 font-semibold"
                  style={{
                    fontSize: '15px',
                    backgroundColor: PALETTE.rite.vellum,
                    color: PALETTE.rite.ink,
                    border: `1px solid ${PALETTE.rite.bronze}`,
                    borderRadius: '6px',
                  }}
                >
                  Codex
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playRiteClick();
                  onExit();
                }}
                className="tap-target px-4 py-3 font-semibold"
                style={{
                  fontSize: '15px',
                  border: `1px solid ${PALETTE.axiom.hairline}`,
                  borderRadius: '3px',
                }}
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

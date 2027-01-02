import { useCallback, useEffect, useRef, useState } from 'react';
import { selectNextTask, updateLeitnerCard } from '../engine/leitner';
import { getPracticeModule } from '../modules/registry';
import {
  AddSubConfig,
  AddSubRange,
  CarryMode,
  DivisionConfig,
  FactorScope,
  MulDivRange,
  MultiplicationConfig,
  PracticeTask,
  RemainderMode,
} from '../modules/types';
import {
  clearActivePracticeState,
  getActivePracticeState,
  getCardsByModule,
  getRawModuleSettings,
  saveActivePracticeState,
  saveAttempt,
  saveCard,
  saveModuleSettings,
  saveSession,
} from '../storage/repository';
import {
  ActivePracticeState,
  AppPreferences,
  AttemptOutcomeKind,
  classifyAttemptOutcome,
  LeitnerCard,
  TrainingSession,
} from '../storage/schema';
import {
  describeActivePracticeProgress,
  isResumablePracticeState,
} from '../utils/activePractice';
import { getWrongAnswerFeedback } from '../utils/feedback';
import {
  formatAnswerSlotAriaLabel,
  getDisplayedRoundTaskNumber,
  getFeedbackAdvanceDelayMs,
  getRoundDotState,
} from '../utils/feedbackTiming';
import { pickMessage } from '../utils/messages';
import { formatCount, formatDueCardsHint, pluralize } from '../utils/pluralize';
import { playCelebrationSound, playCorrectSound, playGentleTryAgainSound } from '../utils/sound';
import { useScrollToTop } from '../utils/useScrollToTop';
import { AnimalCompanion, CompanionMood } from './AnimalCompanion';
import { ConfirmDialog } from './ConfirmDialog';
import { FireworksOverlay } from './FireworksOverlay';
import { MathKeypad } from './MathKeypad';
import { PauseDialog } from './PauseDialog';

interface PracticeViewProps {
  moduleId: string;
  routeStage: 'setup' | 'playing';
  initialConfigOverride?: Record<string, unknown> | null;
  autoStart?: boolean;
  resumeOnMount?: boolean;
  activePractice: ActivePracticeState | null;
  preferences: AppPreferences;
  onToggleSound: () => void;
  onEnterRound: () => void;
  onLeaveRoundToSetup: () => void;
  onReplaceWithSetup: () => void;
  onActivePracticeSnapshot: (snapshot: ActivePracticeState) => void;
  onDiscardActivePractice: () => void;
  onExit: () => void;
  onDataChanged: () => void;
}

type Stage = 'setup' | 'playing' | 'finished';

export function PracticeView({
  moduleId,
  routeStage,
  initialConfigOverride,
  autoStart = false,
  resumeOnMount = false,
  activePractice,
  preferences,
  onToggleSound,
  onEnterRound,
  onLeaveRoundToSetup,
  onReplaceWithSetup,
  onActivePracticeSnapshot,
  onDiscardActivePractice,
  onExit,
  onDataChanged,
}: PracticeViewProps) {
  const module = getPracticeModule(moduleId);

  const [config, setConfig] = useState<any>(() =>
    module ? module.normalizeConfig(initialConfigOverride ?? null) : null,
  );
  const [configLoaded, setConfigLoaded] = useState(false);
  const [stage, setStage] = useState<Stage>('setup');
  const [cards, setCards] = useState<LeitnerCard[]>([]);

  useScrollToTop(`${stage}:${configLoaded}`);

  // Active task state
  const [currentTask, setCurrentTask] = useState<PracticeTask | null>(null);
  const [isReviewCard, setIsReviewCard] = useState(false);
  const [reviewReason, setReviewReason] = useState<'due' | 'revealed' | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [remainderInput, setRemainderInput] = useState('');
  const [editingRemainder, setEditingRemainder] = useState(false);
  const [tries, setTries] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState(false);

  // Calm emotional feedback state
  const [mood, setMood] = useState<CompanionMood>('idle');
  const [speech, setSpeech] = useState(() => pickMessage('ready', 0));
  const [slotStatus, setSlotStatus] = useState<'default' | 'correct' | 'gentle'>('default');
  const [wiggleKey, setWiggleKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [burstIntensity, setBurstIntensity] = useState<'small' | 'celebration'>('small');
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [awaitingManualAdvance, setAwaitingManualAdvance] = useState(false);
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [confirmDiscardPaused, setConfirmDiscardPaused] = useState(false);

  // Session counters (no visible timer!)
  const [solvedCount, setSolvedCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [solvedWithoutHintCount, setSolvedWithoutHintCount] = useState(0);
  const [hintSolvedCount, setHintSolvedCount] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [roundOutcomes, setRoundOutcomes] = useState<AttemptOutcomeKind[]>([]);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const sessionRef = useRef<TrainingSession | null>(null);
  const recentKeysRef = useRef<string[]>([]);
  const advanceTimerRef = useRef<number | null>(null);
  const exitingSessionRef = useRef(false);
  const pendingFinishRef = useRef(false);
  const pendingNextRef = useRef<{
    task: PracticeTask;
    fromReview: boolean;
    reviewReason: 'due' | 'revealed' | null;
    nextCompleted: number;
  } | null>(null);

  // Accessibility focus targets & live-region deduplication
  const answerSlotRef = useRef<HTMLDivElement | null>(null);
  const remainderSlotRef = useRef<HTMLDivElement | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);
  const finishedHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const pauseDialogOpenRef = useRef(pauseDialogOpen);
  pauseDialogOpenRef.current = pauseDialogOpen;
  const speechRef = useRef(speech);
  speechRef.current = speech;

  const focusElementSafely = useCallback((elRef: { current: HTMLElement | null }) => {
    window.requestAnimationFrame(() => {
      if (pauseDialogOpenRef.current) return;
      elRef.current?.focus({ preventScroll: true });
    });
  }, []);

  // Post-commit focus management: runs after React mounts/enables the target control
  useEffect(() => {
    if (stage === 'playing' && currentTask && !revealedSolution && !pauseDialogOpenRef.current) {
      answerSlotRef.current?.focus({ preventScroll: true });
    }
  }, [stage, currentTask, revealedSolution]);

  useEffect(() => {
    if (stage === 'playing' && (awaitingManualAdvance || revealedSolution) && !pauseDialogOpenRef.current) {
      submitButtonRef.current?.focus({ preventScroll: true });
    }
  }, [stage, awaitingManualAdvance, revealedSolution]);

  useEffect(() => {
    if (stage === 'finished') {
      finishedHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [stage]);

  // Silent background duration tracker with pause protection on tab switch / pause overlay
  const taskElapsedMsRef = useRef(0);
  const activeStartTsRef = useRef<number | null>(null);

  const pauseTaskTimer = useCallback(() => {
    if (activeStartTsRef.current !== null) {
      taskElapsedMsRef.current += performance.now() - activeStartTsRef.current;
      activeStartTsRef.current = null;
    }
  }, []);

  const resumeTaskTimer = useCallback(() => {
    if (activeStartTsRef.current === null) {
      activeStartTsRef.current = performance.now();
    }
  }, []);

  const startTaskTimer = useCallback((initialElapsedMs = 0) => {
    taskElapsedMsRef.current = initialElapsedMs;
    activeStartTsRef.current = performance.now();
  }, []);

  const readElapsedMs = useCallback(() => {
    let total = taskElapsedMsRef.current;
    if (activeStartTsRef.current !== null) {
      total += performance.now() - activeStartTsRef.current;
    }
    return Math.round(total);
  }, []);

  const clearPendingAdvance = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    pendingNextRef.current = null;
    pendingFinishRef.current = false;
    setAwaitingManualAdvance(false);
  }, []);

  useEffect(() => clearPendingAdvance, [clearPendingAdvance]);

  const buildSnapshot = useCallback(
    (overrides?: Partial<ActivePracticeState>): ActivePracticeState | null => {
      if (!module || !config || !sessionRef.current || !currentTask) return null;
      return {
        version: 1,
        moduleId: module.id,
        config: { ...config },
        session: { ...sessionRef.current },
        currentTask,
        isReviewCard,
        reviewReason,
        solvedCount,
        completedCount,
        solvedWithoutHintCount,
        hintSolvedCount,
        revealedCount,
        roundOutcomes,
        firstTryCount,
        recentKeys: [...recentKeysRef.current],
        tries,
        showHint,
        revealedSolution,
        answerInput,
        remainderInput,
        taskElapsedMs: readElapsedMs(),
        updatedAt: Date.now(),
        paused: false,
        ...overrides,
      };
    },
    [
      module,
      config,
      currentTask,
      isReviewCard,
      reviewReason,
      solvedCount,
      completedCount,
      solvedWithoutHintCount,
      hintSolvedCount,
      revealedCount,
      roundOutcomes,
      firstTryCount,
      tries,
      showHint,
      revealedSolution,
      answerInput,
      remainderInput,
      readElapsedMs,
    ],
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pauseTaskTimer();
        if (stage === 'playing' && !isAdvancing && !pauseDialogOpen && !exitingSessionRef.current) {
          const snapshot = buildSnapshot({ paused: false });
          if (snapshot) {
            void saveActivePracticeState(snapshot);
          }
        }
      } else if (
        stage === 'playing' &&
        !isAdvancing &&
        !pauseDialogOpen &&
        !exitingSessionRef.current
      ) {
        resumeTaskTimer();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [stage, isAdvancing, pauseDialogOpen, pauseTaskTimer, resumeTaskTimer, buildSnapshot]);

  // Continuously persist active task progress so page reloads never lose current task or tries
  useEffect(() => {
    if (stage !== 'playing' || isAdvancing || pauseDialogOpen || exitingSessionRef.current) return;
    const snapshot = buildSnapshot({ paused: false });
    if (!snapshot) return;
    void saveActivePracticeState(snapshot);
  }, [stage, isAdvancing, pauseDialogOpen, buildSnapshot]);

  const applyLoadedTask = useCallback(
    (
      task: PracticeTask,
      fromReview: boolean,
      nextReviewReason: 'due' | 'revealed' | null,
      countSoFar: number,
      options?: { focusAnswer?: boolean },
    ) => {
      setCurrentTask(task);
      setIsReviewCard(fromReview);
      setReviewReason(nextReviewReason);
      setAnswerInput('');
      setRemainderInput('');
      setEditingRemainder(false);
      setTries(0);
      setShowHint(false);
      setRevealedSolution(false);
      setSlotStatus('default');
      setMood('idle');
      setSpeech(pickMessage('ready', countSoFar));
      setBurstKey(0);
      setBurstIntensity('small');
      setIsAdvancing(false);
      setAwaitingManualAdvance(false);
      startTaskTimer(0);
      if (options?.focusAnswer) {
        focusElementSafely(answerSlotRef);
      }
    },
    [startTaskTimer, focusElementSafely],
  );

  const buildPausedSnapshot = useCallback((): ActivePracticeState | null => {
    if (isAdvancing && pendingNextRef.current) {
      const pending = pendingNextRef.current;
      return buildSnapshot({
        currentTask: pending.task,
        isReviewCard: pending.fromReview,
        reviewReason: pending.reviewReason,
        completedCount: pending.nextCompleted,
        tries: 0,
        showHint: false,
        revealedSolution: false,
        answerInput: '',
        remainderInput: '',
        taskElapsedMs: 0,
        updatedAt: Date.now(),
        paused: true,
      });
    }
    return buildSnapshot({ paused: true });
  }, [isAdvancing, buildSnapshot]);

  const stageRef = useRef<Stage>(stage);
  stageRef.current = stage;
  const routeStageRef = useRef<'setup' | 'playing'>(routeStage);
  routeStageRef.current = routeStage;
  const buildPausedSnapshotRef = useRef(buildPausedSnapshot);
  buildPausedSnapshotRef.current = buildPausedSnapshot;
  const onActivePracticeSnapshotRef = useRef(onActivePracticeSnapshot);
  onActivePracticeSnapshotRef.current = onActivePracticeSnapshot;
  const onDataChangedRef = useRef(onDataChanged);
  onDataChangedRef.current = onDataChanged;

  // Auto-pause and persist running progress if PracticeView unmounts during an active round (e.g. Browser Back to Home)
  useEffect(() => {
    return () => {
      if (stageRef.current === 'playing' && !exitingSessionRef.current) {
        const snapshot = buildPausedSnapshotRef.current();
        if (snapshot) {
          onActivePracticeSnapshotRef.current(snapshot);
          void saveActivePracticeState(snapshot).then(() => onDataChangedRef.current());
        }
      }
    };
  }, []);

  const beginSession = useCallback(
    async (
      activeConfig: any,
      loadedCards: LeitnerCard[],
      options?: { skipHistoryPush?: boolean },
    ) => {
      if (!module) return;
      exitingSessionRef.current = false;
      clearPendingAdvance();
      setBurstKey(0);
      setBurstIntensity('small');
      await saveModuleSettings(module.id, activeConfig);

      const now = Date.now();
      const newSession: TrainingSession = {
        id: `${module.id}-${now}-${Math.random().toString(36).slice(2, 7)}`,
        moduleId: module.id,
        startedAt: now,
        endedAt: now,
        mode: activeConfig.mode,
        configLabel: module.describeConfig(activeConfig),
        configSnapshot: { ...activeConfig },
        solvedCount: 0,
        completedCount: 0,
        solvedWithoutHintCount: 0,
        hintSolvedCount: 0,
        revealedCount: 0,
        firstTryCount: 0,
      };
      const { task, fromReview, reviewReason: firstReviewReason } = selectNextTask(
        module,
        activeConfig,
        loadedCards,
        [],
      );
      const nextRecentKeys = [task.taskKey];

      sessionRef.current = newSession;
      recentKeysRef.current = nextRecentKeys;
      setConfig(activeConfig);
      setSolvedCount(0);
      setCompletedCount(0);
      setSolvedWithoutHintCount(0);
      setHintSolvedCount(0);
      setRevealedCount(0);
      setRoundOutcomes([]);
      setFirstTryCount(0);
      setPauseDialogOpen(false);

      const initialSnapshot: ActivePracticeState = {
        version: 1,
        moduleId: module.id,
        config: { ...activeConfig },
        session: newSession,
        currentTask: task,
        isReviewCard: fromReview,
        reviewReason: firstReviewReason,
        solvedCount: 0,
        completedCount: 0,
        solvedWithoutHintCount: 0,
        hintSolvedCount: 0,
        revealedCount: 0,
        roundOutcomes: [],
        firstTryCount: 0,
        recentKeys: nextRecentKeys,
        tries: 0,
        showHint: false,
        revealedSolution: false,
        answerInput: '',
        remainderInput: '',
        taskElapsedMs: 0,
        updatedAt: now,
        paused: false,
      };
      onActivePracticeSnapshot(initialSnapshot);
      await saveActivePracticeState(initialSnapshot);
      onDataChanged();

      setStage('playing');
      applyLoadedTask(task, fromReview, firstReviewReason, 0, { focusAnswer: true });
      if (!options?.skipHistoryPush && routeStageRef.current !== 'playing') {
        onEnterRound();
      }
    },
    [module, clearPendingAdvance, onActivePracticeSnapshot, onDataChanged, applyLoadedTask, onEnterRound],
  );

  const resumeSession = useCallback(
    async (saved: ActivePracticeState, options?: { skipHistoryPush?: boolean }) => {
      if (!module || !isResumablePracticeState(saved)) return;
      exitingSessionRef.current = false;
      clearPendingAdvance();
      setBurstKey(0);
      setBurstIntensity('small');

      const normalized = module.normalizeConfig(saved.config);
      const savedCompleted = saved.completedCount ?? saved.solvedCount;
      const savedHint = saved.hintSolvedCount ?? 0;
      const savedWithoutHint =
        saved.solvedWithoutHintCount ?? Math.max(0, saved.solvedCount - savedHint);
      const savedRevealed = saved.revealedCount ?? 0;
      const savedOutcomes = saved.roundOutcomes ?? [];

      sessionRef.current = { ...saved.session };
      recentKeysRef.current = [...saved.recentKeys];
      setConfig(normalized);
      setSolvedCount(saved.solvedCount);
      setCompletedCount(savedCompleted);
      setSolvedWithoutHintCount(savedWithoutHint);
      setHintSolvedCount(savedHint);
      setRevealedCount(savedRevealed);
      setRoundOutcomes(savedOutcomes);
      setFirstTryCount(saved.firstTryCount);
      setCurrentTask(saved.currentTask);
      setIsReviewCard(saved.isReviewCard);
      setReviewReason(saved.reviewReason ?? (saved.isReviewCard ? 'due' : null));
      setAnswerInput(
        saved.revealedSolution
          ? String(saved.currentTask.expectedAnswer)
          : saved.answerInput ?? '',
      );
      setRemainderInput(
        saved.revealedSolution && saved.currentTask.needsRemainderInput
          ? String(saved.currentTask.expectedRemainder ?? 0)
          : saved.remainderInput ?? '',
      );
      setEditingRemainder(false);
      setTries(saved.tries ?? 0);
      setShowHint(Boolean(saved.showHint));
      setRevealedSolution(Boolean(saved.revealedSolution));
      setSlotStatus('default');
      setMood(saved.revealedSolution ? 'encourage' : 'idle');
      setSpeech(
        saved.revealedSolution
          ? saved.currentTask.needsRemainderInput
            ? `Kein Problem! Die Lösung ist ${saved.currentTask.expectedAnswer} Rest ${saved.currentTask.expectedRemainder ?? 0}. Wir üben sie später noch einmal ganz in Ruhe.`
            : `Kein Problem! Die Lösung ist ${saved.currentTask.expectedAnswer}. Wir üben sie später einfach noch einmal in Ruhe.`
          : normalized.mode === 'round'
            ? `Willkommen zurück! Weiter geht’s bei Aufgabe ${Math.min(savedCompleted + 1, normalized.roundSize)} von ${normalized.roundSize}.`
            : 'Willkommen zurück! Rechne einfach ganz in Ruhe weiter.',
      );
      setIsAdvancing(false);
      setPauseDialogOpen(false);
      startTaskTimer(saved.taskElapsedMs ?? 0);

      const resumedSnapshot: ActivePracticeState = {
        ...saved,
        config: { ...normalized },
        paused: false,
        updatedAt: Date.now(),
      };
      onActivePracticeSnapshot(resumedSnapshot);
      await saveActivePracticeState(resumedSnapshot);
      onDataChanged();
      setStage('playing');
      focusElementSafely(saved.revealedSolution ? submitButtonRef : answerSlotRef);
      if (!options?.skipHistoryPush && routeStageRef.current !== 'playing') {
        onEnterRound();
      }
    },
    [
      module,
      clearPendingAdvance,
      startTaskTimer,
      onActivePracticeSnapshot,
      onDataChanged,
      focusElementSafely,
      onEnterRound,
    ],
  );

  const didAutoInitRef = useRef(false);
  const autoStartRef = useRef(autoStart);
  autoStartRef.current = autoStart;
  const resumeOnMountRef = useRef(resumeOnMount);
  resumeOnMountRef.current = resumeOnMount;
  const beginSessionRef = useRef(beginSession);
  beginSessionRef.current = beginSession;
  const resumeSessionRef = useRef(resumeSession);
  resumeSessionRef.current = resumeSession;
  const onReplaceWithSetupRef = useRef(onReplaceWithSetup);
  onReplaceWithSetupRef.current = onReplaceWithSetup;

  // Load persisted settings, Zettelkasten cards, and optionally resume a saved round once on mount
  useEffect(() => {
    if (!module) return;
    let cancelled = false;
    setConfigLoaded(false);

    void Promise.all([
      getRawModuleSettings(module.id),
      getCardsByModule(module.id),
      getActivePracticeState(),
    ]).then(([savedRaw, modCards, savedActive]) => {
      if (cancelled) return;
      const mergedRaw = initialConfigOverride
        ? { ...(savedRaw ?? {}), ...initialConfigOverride }
        : savedRaw;
      const normalized = module.normalizeConfig(mergedRaw);
      setConfig(normalized);
      setCards(modCards);
      setConfigLoaded(true);

      if (didAutoInitRef.current) return;
      didAutoInitRef.current = true;

      if (resumeOnMountRef.current || routeStageRef.current === 'playing') {
        if (
          savedActive &&
          savedActive.moduleId === module.id &&
          isResumablePracticeState(savedActive)
        ) {
          void resumeSessionRef.current(savedActive, {
            skipHistoryPush: routeStageRef.current === 'playing',
          });
        } else if (autoStartRef.current) {
          void beginSessionRef.current(normalized, modCards, {
            skipHistoryPush: routeStageRef.current === 'playing',
          });
        } else if (routeStageRef.current === 'playing') {
          onReplaceWithSetupRef.current();
        }
      } else if (autoStartRef.current) {
        void beginSessionRef.current(normalized, modCards);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [module, initialConfigOverride]);

  const prevRouteStageRef = useRef<'setup' | 'playing'>(routeStage);

  // Keep local stage aligned with browser Back/Forward transitions without losing progress
  useEffect(() => {
    if (routeStage === prevRouteStageRef.current) return;
    prevRouteStageRef.current = routeStage;
    if (!configLoaded || !module) return;

    if (routeStage === 'setup') {
      setBurstKey(0);
      setBurstIntensity('small');
      if (stage === 'playing') {
        pauseTaskTimer();
        const snapshot = buildPausedSnapshot();
        clearPendingAdvance();
        setPauseDialogOpen(false);
        setIsAdvancing(false);
        setStage('setup');
        if (snapshot) {
          onActivePracticeSnapshot(snapshot);
          void saveActivePracticeState(snapshot).then(() => onDataChanged());
        }
      } else if (stage === 'finished') {
        setStage('setup');
      }
      return;
    }

    if (routeStage === 'playing' && stage === 'setup') {
      let cancelled = false;
      void getActivePracticeState().then((saved) => {
        if (cancelled) return;
        if (saved && saved.moduleId === module.id && isResumablePracticeState(saved)) {
          void resumeSession(saved, { skipHistoryPush: true });
        } else {
          onReplaceWithSetup();
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [
    routeStage,
    configLoaded,
    module,
    stage,
    pauseTaskTimer,
    buildPausedSnapshot,
    clearPendingAdvance,
    onActivePracticeSnapshot,
    onDataChanged,
    resumeSession,
    onReplaceWithSetup,
  ]);

  const updateConfig = useCallback(
    (patch: Record<string, unknown>) => {
      if (!module) return;
      setConfig((prev: any) => {
        const next = module.normalizeConfig({ ...(prev ?? {}), ...patch });
        void saveModuleSettings(module.id, next).then(() => onDataChanged());
        return next;
      });
    },
    [module, onDataChanged],
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (isAdvancing || revealedSolution || pauseDialogOpen) return;
      setSlotStatus('default');
      setMood('thinking');
      if (editingRemainder) {
        setRemainderInput((prev) => (prev.length >= 3 ? prev : prev === '0' ? digit : prev + digit));
      } else {
        setAnswerInput((prev) => (prev.length >= 5 ? prev : prev === '0' ? digit : prev + digit));
      }
    },
    [isAdvancing, revealedSolution, pauseDialogOpen, editingRemainder],
  );

  const handleBackspace = useCallback(() => {
    if (isAdvancing || revealedSolution || pauseDialogOpen) return;
    setSlotStatus('default');
    if (editingRemainder) {
      setRemainderInput((prev) => prev.slice(0, -1));
    } else {
      setAnswerInput((prev) => prev.slice(0, -1));
    }
  }, [isAdvancing, revealedSolution, pauseDialogOpen, editingRemainder]);

  const completeTask = useCallback(
    async (outcome: {
      tries: number;
      usedHint: boolean;
      revealedSolution: boolean;
      responseMs: number;
    }) => {
      if (!module || !currentTask || !sessionRef.current || !config) return;
      setIsAdvancing(true);
      pauseTaskTimer();

      const now = Date.now();
      const outcomeKind = classifyAttemptOutcome(outcome);
      const existingCard = cards.find((c) => c.taskKey === currentTask.taskKey);
      const updatedCard = updateLeitnerCard(existingCard, {
        task: currentTask,
        tries: outcome.tries,
        usedHint: outcome.usedHint,
        revealedSolution: outcome.revealedSolution,
        responseMs: outcome.responseMs,
        now,
      });

      const nextCards = [
        ...cards.filter((c) => c.taskKey !== updatedCard.taskKey),
        updatedCard,
      ];
      setCards(nextCards);

      const firstTryClean = outcome.tries === 1 && outcomeKind === 'solved';
      const nextCompleted = completedCount + 1;
      const nextSolvedWithoutHint = solvedWithoutHintCount + (outcomeKind === 'solved' ? 1 : 0);
      const nextHintSolved = hintSolvedCount + (outcomeKind === 'solved-with-hint' ? 1 : 0);
      const nextRevealed = revealedCount + (outcomeKind === 'revealed-solution' ? 1 : 0);
      const nextSolved = nextSolvedWithoutHint + nextHintSolved;
      const nextFirstTry = firstTryCount + (firstTryClean ? 1 : 0);
      const nextOutcomes = [...roundOutcomes, outcomeKind];

      setCompletedCount(nextCompleted);
      setSolvedWithoutHintCount(nextSolvedWithoutHint);
      setHintSolvedCount(nextHintSolved);
      setRevealedCount(nextRevealed);
      setSolvedCount(nextSolved);
      setFirstTryCount(nextFirstTry);
      setRoundOutcomes(nextOutcomes);

      const updatedSession: TrainingSession = {
        ...sessionRef.current,
        endedAt: now,
        solvedCount: nextSolved,
        completedCount: nextCompleted,
        solvedWithoutHintCount: nextSolvedWithoutHint,
        hintSolvedCount: nextHintSolved,
        revealedCount: nextRevealed,
        firstTryCount: nextFirstTry,
      };
      sessionRef.current = updatedSession;

      const finishedRound = config.mode === 'round' && nextCompleted >= config.roundSize;
      let nextSelection: {
        task: PracticeTask;
        fromReview: boolean;
        reviewReason: 'due' | 'revealed' | null;
      } | null = null;
      let nextRecentKeys = recentKeysRef.current;

      const delayMs = getFeedbackAdvanceDelayMs(
        preferences.feedbackAdvanceMode,
        outcome.revealedSolution,
      );
      pendingFinishRef.current = finishedRound;

      if (!finishedRound) {
        nextSelection = selectNextTask(module, config, nextCards, recentKeysRef.current);
        nextRecentKeys = [...recentKeysRef.current.slice(-6), nextSelection.task.taskKey];
        recentKeysRef.current = nextRecentKeys;
        pendingNextRef.current = {
          task: nextSelection.task,
          fromReview: nextSelection.fromReview,
          reviewReason: nextSelection.reviewReason,
          nextCompleted,
        };
      } else {
        exitingSessionRef.current = true;
        pendingNextRef.current = null;
      }

      if (delayMs === null) {
        setAwaitingManualAdvance(true);
        focusElementSafely(submitButtonRef);
      }

      const promptStr = `${currentTask.operandA} ${currentTask.operator} ${currentTask.operandB}`;
      await Promise.all([
        saveCard(updatedCard),
        saveSession(updatedSession),
        saveAttempt({
          id: `att-${now}-${Math.random().toString(36).slice(2, 7)}`,
          sessionId: updatedSession.id,
          moduleId: currentTask.moduleId,
          taskKey: currentTask.taskKey,
          prompt: promptStr,
          firstTryCorrect: firstTryClean,
          tries: outcome.tries,
          usedHint: outcome.usedHint,
          revealedSolution: outcome.revealedSolution,
          outcome: outcomeKind,
          responseMs: outcome.responseMs,
          tags: currentTask.tags,
          timestamp: now,
        }),
        finishedRound
          ? clearActivePracticeState()
          : saveActivePracticeState({
              version: 1,
              moduleId: module.id,
              config: { ...config },
              session: updatedSession,
              currentTask: nextSelection!.task,
              isReviewCard: nextSelection!.fromReview,
              reviewReason: nextSelection!.reviewReason,
              solvedCount: nextSolved,
              completedCount: nextCompleted,
              solvedWithoutHintCount: nextSolvedWithoutHint,
              hintSolvedCount: nextHintSolved,
              revealedCount: nextRevealed,
              roundOutcomes: nextOutcomes,
              firstTryCount: nextFirstTry,
              recentKeys: nextRecentKeys,
              tries: 0,
              showHint: false,
              revealedSolution: false,
              answerInput: '',
              remainderInput: '',
              taskElapsedMs: 0,
              updatedAt: now,
              paused: false,
            }),
      ]);
      onDataChanged();

      const commitPendingAdvance = () => {
        if (advanceTimerRef.current !== null) {
          window.clearTimeout(advanceTimerRef.current);
          advanceTimerRef.current = null;
        }
        setAwaitingManualAdvance(false);
        if (pendingFinishRef.current) {
          pendingFinishRef.current = false;
          pendingNextRef.current = null;
          setIsAdvancing(false);
          setStage('finished');
          setMood('celebrate');
          setBurstIntensity('celebration');
          setBurstKey((k) => k + 1);
          playCelebrationSound(preferences.soundEnabled);
          focusElementSafely(finishedHeadingRef);
        } else if (pendingNextRef.current) {
          const pending = pendingNextRef.current;
          pendingNextRef.current = null;
          applyLoadedTask(
            pending.task,
            pending.fromReview,
            pending.reviewReason,
            pending.nextCompleted,
            { focusAnswer: true },
          );
        }
      };

      if (delayMs !== null) {
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          commitPendingAdvance();
        }, delayMs);
      }
    },
    [
      module,
      currentTask,
      config,
      cards,
      completedCount,
      solvedWithoutHintCount,
      hintSolvedCount,
      revealedCount,
      roundOutcomes,
      firstTryCount,
      onDataChanged,
      preferences.soundEnabled,
      preferences.feedbackAdvanceMode,
      pauseTaskTimer,
      applyLoadedTask,
      focusElementSafely,
    ],
  );

  const advancePendingTaskNow = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setAwaitingManualAdvance(false);
    if (pendingFinishRef.current) {
      pendingFinishRef.current = false;
      pendingNextRef.current = null;
      setIsAdvancing(false);
      setStage('finished');
      setMood('celebrate');
      setBurstIntensity('celebration');
      setBurstKey((k) => k + 1);
      playCelebrationSound(preferences.soundEnabled);
      focusElementSafely(finishedHeadingRef);
    } else if (pendingNextRef.current) {
      const pending = pendingNextRef.current;
      pendingNextRef.current = null;
      applyLoadedTask(
        pending.task,
        pending.fromReview,
        pending.reviewReason,
        pending.nextCompleted,
        { focusAnswer: true },
      );
    }
  }, [preferences.soundEnabled, applyLoadedTask, focusElementSafely]);

  const handleSubmit = useCallback(() => {
    if (!currentTask || pauseDialogOpen) return;

    if (awaitingManualAdvance) {
      advancePendingTaskNow();
      return;
    }

    if (isAdvancing) return;

    if (revealedSolution) {
      void completeTask({
        tries: Math.max(tries, 1),
        usedHint: showHint,
        revealedSolution: true,
        responseMs: readElapsedMs(),
      });
      return;
    }

    if (answerInput.trim() === '') return;

    const givenAnswer = Number(answerInput);
    const givenRemainder = remainderInput.trim() === '' ? 0 : Number(remainderInput);
    const expectedRem = currentTask.expectedRemainder ?? 0;
    const isCorrect =
      givenAnswer === currentTask.expectedAnswer &&
      (!currentTask.needsRemainderInput || givenRemainder === expectedRem);

    const nextTries = tries + 1;
    setTries(nextTries);

    if (isCorrect) {
      setSlotStatus('correct');
      setMood('happy');
      let praise = pickMessage('correct', solvedCount + nextTries);
      if (praise === speechRef.current) {
        praise = pickMessage('correct', solvedCount + nextTries + 1);
      }
      setSpeech(praise);
      setBurstIntensity('small');
      setBurstKey((k) => k + 1);
      playCorrectSound(preferences.soundEnabled);
      void completeTask({
        tries: nextTries,
        usedHint: showHint,
        revealedSolution: false,
        responseMs: readElapsedMs(),
      });
    } else {
      setSlotStatus('gentle');
      setMood('encourage');
      setWiggleKey((k) => k + 1);
      playGentleTryAgainSound(preferences.soundEnabled);

      let feedback = getWrongAnswerFeedback(
        currentTask,
        givenAnswer,
        givenRemainder,
        nextTries + solvedCount,
      );
      if (feedback.message === speechRef.current) {
        feedback = getWrongAnswerFeedback(
          currentTask,
          givenAnswer,
          givenRemainder,
          nextTries + solvedCount + 1,
        );
      }
      setSpeech(feedback.message);

      if (feedback.focusRemainder) {
        setEditingRemainder(true);
        setRemainderInput('');
        focusElementSafely(remainderSlotRef);
      } else {
        setAnswerInput('');
        setRemainderInput('');
        setEditingRemainder(false);
        focusElementSafely(answerSlotRef);
      }
    }
  }, [
    currentTask,
    pauseDialogOpen,
    awaitingManualAdvance,
    advancePendingTaskNow,
    isAdvancing,
    revealedSolution,
    answerInput,
    remainderInput,
    tries,
    solvedCount,
    showHint,
    preferences.soundEnabled,
    readElapsedMs,
    completeTask,
    focusElementSafely,
  ]);

  const handleRevealSolution = () => {
    if (!currentTask || isAdvancing || pauseDialogOpen) return;
    setRevealedSolution(true);
    setAnswerInput(String(currentTask.expectedAnswer));
    if (currentTask.needsRemainderInput) {
      setRemainderInput(String(currentTask.expectedRemainder ?? 0));
    }
    setSlotStatus('default');
    setMood('encourage');
    setSpeech(
      currentTask.needsRemainderInput
        ? `Kein Problem! Die Lösung ist ${currentTask.expectedAnswer} Rest ${currentTask.expectedRemainder ?? 0}. Wir üben sie später noch einmal ganz in Ruhe.`
        : `Kein Problem! Die Lösung ist ${currentTask.expectedAnswer}. Wir üben sie später einfach noch einmal in Ruhe.`,
    );
    focusElementSafely(submitButtonRef);
  };

  const handleOpenPauseDialog = () => {
    if (isAdvancing) {
      if (pendingFinishRef.current) {
        advancePendingTaskNow();
        return;
      }
      const pending = pendingNextRef.current;
      if (!pending) return;
      clearPendingAdvance();
      applyLoadedTask(
        pending.task,
        pending.fromReview,
        pending.reviewReason,
        pending.nextCompleted,
      );
    }
    pauseTaskTimer();
    setPauseDialogOpen(true);
  };

  const handleContinueFromPause = () => {
    setPauseDialogOpen(false);
    resumeTaskTimer();
  };

  const handlePauseSession = () => {
    exitingSessionRef.current = true;
    setPauseDialogOpen(false);
    clearPendingAdvance();
    const snapshot = buildSnapshot({ paused: true });
    if (snapshot) {
      onActivePracticeSnapshot(snapshot);
      void saveActivePracticeState(snapshot).then(() => {
        onDataChanged();
        onExit();
      });
    } else {
      onExit();
    }
  };

  const handleEndSession = () => {
    exitingSessionRef.current = true;
    setPauseDialogOpen(false);
    clearPendingAdvance();
    setBurstKey(0);
    setBurstIntensity('small');
    sessionRef.current = null;
    setCurrentTask(null);
    setIsAdvancing(false);
    onDiscardActivePractice();
    setStage('setup');
    onLeaveRoundToSetup();
  };

  if (!module || !configLoaded || !config) {
    return (
      <div className="main-content">
        <p>Wird vorbereitet…</p>
      </div>
    );
  }

  // Stage 1: Calm Pre-Practice Configuration
  if (stage === 'setup') {
    const isAddSub = module.id === 'addition' || module.id === 'subtraction';
    const isMul = module.id === 'multiplication';
    const isDiv = module.id === 'division';
    const dueCount = cards.filter(
      (c) => c.nextDueAt <= Date.now() && module.matchesConfig(c.tags, config),
    ).length;
    const resumableForModule =
      activePractice && activePractice.moduleId === module.id
        ? describeActivePracticeProgress(activePractice)
        : null;

    return (
      <>
        <header className="top-bar">
          <button type="button" className="icon-btn" onClick={onExit}>
            ← Themen
          </button>
          <span className="top-bar__title">{module.title}</span>
          <button
            type="button"
            className="icon-btn icon-btn--square"
            onClick={onToggleSound}
            aria-label={preferences.soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
          >
            {preferences.soundEnabled ? '🔊' : '🔇'}
          </button>
        </header>

        <main className="main-content" style={{ paddingBottom: '32px' }}>
          <div className="companion-speech">
            <AnimalCompanion companion={preferences.companion} mood="idle" size={56} />
            <p className="companion-speech__bubble">
              Wähle einfach aus, womit du dich heute wohlfühlst. Deine Auswahl bleibt gespeichert!
            </p>
          </div>

          {resumableForModule && activePractice && (
            <section className="resume-card" aria-labelledby="setup-resume-heading">
              <div className="resume-card__top">
                <div className="resume-card__info">
                  <span className="resume-card__badge">{resumableForModule.badgeLabel}</span>
                  <h2 id="setup-resume-heading" className="resume-card__title">
                    {resumableForModule.headline}
                  </h2>
                  <p className="resume-card__meta">{resumableForModule.detail}</p>
                </div>
              </div>

              {resumableForModule.isRound && resumableForModule.totalSteps !== null && (
                <div className="round-dots" aria-hidden="true" style={{ justifyContent: 'flex-start' }}>
                  {Array.from({ length: resumableForModule.totalSteps }, (_, idx) => {
                    const outcome = resumableForModule.roundOutcomes[idx];
                    return (
                      <span
                        key={idx}
                        className={`round-dot ${
                          idx < resumableForModule.completedCount
                            ? outcome === 'revealed-solution'
                              ? 'round-dot--revealed'
                              : 'round-dot--done'
                            : idx === resumableForModule.completedCount
                              ? 'round-dot--current'
                              : ''
                        }`}
                      />
                    );
                  })}
                </div>
              )}

              <div className="resume-card__actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void resumeSession(activePractice)}
                >
                  Runde fortsetzen
                </button>
                <button
                  type="button"
                  className="btn-soft-danger"
                  onClick={() => setConfirmDiscardPaused(true)}
                >
                  {resumableForModule.isRound ? 'Runde beenden' : 'Übung beenden'}
                </button>
              </div>
            </section>
          )}

          <ConfirmDialog
            open={confirmDiscardPaused}
            title={resumableForModule?.isRound ? 'Pausierte Runde beenden?' : 'Pausierte Übung beenden?'}
            description="Die pausierte Stelle wird verworfen, damit du jederzeit frisch starten kannst. Alle bereits gelösten Aufgaben bleiben in deinem Zettelkasten gespeichert."
            confirmLabel={resumableForModule?.isRound ? 'Runde beenden' : 'Übung beenden'}
            onConfirm={onDiscardActivePractice}
            onClose={() => setConfirmDiscardPaused(false)}
          />

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {isAddSub && (
              <>
                <div className="option-group">
                  <span className="option-group__label">Zahlenraum</span>
                  <div className="chip-row">
                    {([10, 20, 100, 1000] as AddSubRange[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`chip ${(config as AddSubConfig).range === r ? 'chip--active' : ''}`}
                        onClick={() => updateConfig({ range: r })}
                      >
                        bis {r.toLocaleString('de-DE')}
                      </button>
                    ))}
                  </div>
                  <p className="option-group__hint">
                    {(config as AddSubConfig).range === 10
                      ? 'Alle Zahlen und Ergebnisse bleiben bis 10 (ohne Zehnerübergang).'
                      : `Alle Zahlen und Ergebnisse bleiben bis ${(config as AddSubConfig).range.toLocaleString('de-DE')}.`}
                  </p>
                </div>

                {(config as AddSubConfig).range > 10 && (
                  <div className="option-group">
                    <span className="option-group__label">Zehnerübergang</span>
                    <div className="chip-row">
                      {(
                        [
                          ['without', 'Ohne Übergang'],
                          ['with', 'Mit Übergang'],
                          ['mixed', 'Gemischt'],
                        ] as [CarryMode, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`chip ${(config as AddSubConfig).carryMode === val ? 'chip--active' : ''}`}
                          onClick={() => updateConfig({ carryMode: val })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {(isMul || isDiv) && (
              <>
                <div className="option-group">
                  <span className="option-group__label">Zahlenraum</span>
                  <div className="chip-row">
                    {([100, 1000, 10000] as MulDivRange[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`chip ${config.range === r ? 'chip--active' : ''}`}
                        onClick={() =>
                          updateConfig({ range: r, rangeModel: 'zahlenraum', focusRow: null })
                        }
                      >
                        bis {r.toLocaleString('de-DE')}
                      </button>
                    ))}
                  </div>
                  <p className="option-group__hint">
                    {isMul && config.range === 100
                      ? 'Kleines Einmaleins – alle Zahlen und Ergebnisse bleiben bis 100.'
                      : `Alle Zahlen und Ergebnisse bleiben bis ${config.range.toLocaleString('de-DE')}.`}
                  </p>
                </div>

                {config.range > 100 && (
                  <div className="option-group">
                    <span className="option-group__label">{isMul ? 'Faktoren' : 'Teiler'}</span>
                    <div className="chip-row">
                      {(
                        (isMul
                          ? [
                              ['one-up-to-10', 'Ein Faktor bis 10'],
                              ['both-large', 'Beide Faktoren größer'],
                            ]
                          : [
                              ['one-up-to-10', 'Teiler bis 10'],
                              ['both-large', 'Größere Teiler'],
                            ]) as [FactorScope, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`chip ${config.factorScope === val ? 'chip--active' : ''}`}
                          onClick={() => updateConfig({ factorScope: val })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isMul && config.range === 100 && (
                  <div className="option-group">
                    <span className="option-group__label">Reihe wählen (optional)</span>
                    <div className="chip-row">
                      <button
                        type="button"
                        className={`chip ${(config as MultiplicationConfig).focusRow === null ? 'chip--active' : ''}`}
                        onClick={() => updateConfig({ focusRow: null })}
                      >
                        Alle Reihen
                      </button>
                      {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((row) => (
                        <button
                          key={row}
                          type="button"
                          style={{ flex: '0 0 auto', minInlineSize: '56px' }}
                          className={`chip ${(config as MultiplicationConfig).focusRow === row ? 'chip--active' : ''}`}
                          onClick={() => updateConfig({ focusRow: row })}
                        >
                          {row}er
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isDiv && (
                  <div className="option-group">
                    <span className="option-group__label">Rest beim Teilen</span>
                    <div className="chip-row">
                      {(
                        [
                          ['exact', 'Glatt ohne Rest'],
                          ['with-remainder', 'Auch mit Rest'],
                        ] as [RemainderMode, string][]
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`chip ${(config as DivisionConfig).remainderMode === val ? 'chip--active' : ''}`}
                          onClick={() => updateConfig({ remainderMode: val })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="option-group">
              <span className="option-group__label">Übungsablauf</span>
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${config.mode === 'round' ? 'chip--active' : ''}`}
                  onClick={() => updateConfig({ mode: 'round' })}
                >
                  Kleine Runde ({formatCount(config.roundSize, 'Aufgabe', 'Aufgaben')})
                </button>
                <button
                  type="button"
                  className={`chip ${config.mode === 'free' ? 'chip--active' : ''}`}
                  onClick={() => updateConfig({ mode: 'free' })}
                >
                  Freies Üben
                </button>
              </div>
              {config.mode === 'round' && (
                <div className="chip-row" style={{ marginTop: '4px' }}>
                  {([8, 10, 12] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`chip ${config.roundSize === sz ? 'chip--active' : ''}`}
                      onClick={() => updateConfig({ roundSize: sz })}
                    >
                      {formatCount(sz, 'Aufgabe', 'Aufgaben')}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {dueCount > 0 && (
            <p style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {formatDueCardsHint(dueCount)}
            </p>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={() => void beginSession(config, cards)}
          >
            Los geht’s!
          </button>
        </main>
      </>
    );
  }

  // Stage 3: Cozy Round Celebration
  if (stage === 'finished') {
    const showBreakdown = hintSolvedCount > 0 || revealedCount > 0;
    const finishedMessage =
      revealedCount === 0 && hintSolvedCount === 0
        ? solvedWithoutHintCount === 1
          ? 'Du hast 1 Aufgabe selbst gelöst. Dein Zettelkasten hat sich gemerkt, was schon richtig gut lief!'
          : `Du hast alle ${formatCount(solvedWithoutHintCount, 'Aufgabe', 'Aufgaben')} selbst gelöst. Dein Zettelkasten hat sich gemerkt, was schon richtig gut lief!`
        : solvedWithoutHintCount > 0 || hintSolvedCount > 0
          ? `${
              solvedWithoutHintCount > 0 && hintSolvedCount > 0
                ? `Du hast ${formatCount(solvedWithoutHintCount, 'Aufgabe', 'Aufgaben')} selbst gelöst und ${formatCount(hintSolvedCount, 'Aufgabe', 'Aufgaben')} mit Tipp gelöst.`
                : solvedWithoutHintCount > 0
                  ? `Du hast ${formatCount(solvedWithoutHintCount, 'Aufgabe', 'Aufgaben')} selbst gelöst.`
                  : `Du hast ${formatCount(hintSolvedCount, 'Aufgabe', 'Aufgaben')} mit Tipp gelöst.`
            }${revealedCount > 0 ? ` ${formatCount(revealedCount, 'Aufgabe', 'Aufgaben')} mit angesehener Lösung ${pluralize(revealedCount, 'ist', 'sind')} im Zettelkasten zum Wiederholen vorgemerkt.` : ''}`
          : `Du hast dir ${formatCount(revealedCount, 'Lösung', 'Lösungen')} in Ruhe angeschaut. Dein Zettelkasten merkt sie sich, damit wir sie später noch einmal gemeinsam üben!`;

    return (
      <>
        <FireworksOverlay
          burstKey={burstKey}
          intensity={burstIntensity}
          disabled={preferences.reducedMotion}
        />
        <header className="top-bar">
          <button type="button" className="icon-btn" onClick={onExit}>
            ← Themen
          </button>
          <span className="top-bar__title">{module.title}</span>
          <span style={{ inlineSize: '44px' }} />
        </header>

        <main className="main-content" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          <div className="card" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '28px 20px' }}>
            <AnimalCompanion companion={preferences.companion} mood="celebrate" size={110} />
            <h1 ref={finishedHeadingRef} tabIndex={-1} style={{ fontSize: '1.6rem', fontWeight: 900 }}>
              {solvedCount > 0 ? 'Wunderbar gemacht!' : 'Runde abgeschlossen!'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>
              {finishedMessage}
            </p>
            {showBreakdown && (
              <div className="outcome-breakdown" aria-label="Ergebnis dieser Runde">
                <div className="outcome-pill outcome-pill--solved">
                  <span className="outcome-pill__count">{solvedWithoutHintCount}</span>
                  <span>Selbst gelöst</span>
                </div>
                <div className="outcome-pill outcome-pill--hint">
                  <span className="outcome-pill__count">{hintSolvedCount}</span>
                  <span>Mit Tipp gelöst</span>
                </div>
                <div className="outcome-pill outcome-pill--revealed">
                  <span className="outcome-pill__count">{revealedCount}</span>
                  <span>{pluralize(revealedCount, 'Lösung angesehen', 'Lösungen angesehen')}</span>
                </div>
              </div>
            )}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void beginSession(config, cards)}
              >
                Noch eine kleine Runde
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setBurstKey(0);
                  setBurstIntensity('small');
                  setStage('setup');
                  onLeaveRoundToSetup();
                }}
              >
                Einstellungen anpassen
              </button>
              <button type="button" className="btn-secondary" onClick={onExit}>
                Zurück zur Übersicht
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  // Stage 2: Stress-free Active Practice with Built-in App Keypad (Zero Timer!)
  const speechToneClass =
    mood === 'happy'
      ? 'companion-speech--happy'
      : mood === 'encourage'
        ? 'companion-speech--encourage'
        : '';

  const displayedRoundTaskNumber = getDisplayedRoundTaskNumber(
    completedCount,
    config.roundSize,
    isAdvancing,
  );

  const playingTitle =
    config.mode === 'free'
      ? completedCount > 0
        ? formatCount(completedCount, 'Aufgabe', 'Aufgaben')
        : 'Freies Üben'
      : `Aufgabe ${displayedRoundTaskNumber} von ${config.roundSize}`;

  return (
    <div className="practice-playing-shell">
      <FireworksOverlay
        burstKey={burstKey}
        intensity={burstIntensity}
        disabled={preferences.reducedMotion}
      />
      <header className="top-bar">
        <button
          type="button"
          className="icon-btn"
          disabled={isAdvancing && pendingNextRef.current === null}
          onClick={handleOpenPauseDialog}
        >
          <span aria-hidden="true">⏸</span> Pause
        </button>
        <span className="top-bar__title" style={{ fontSize: '0.98rem' }}>
          {playingTitle}
        </span>
        <button
          type="button"
          className="icon-btn icon-btn--square"
          onClick={onToggleSound}
          aria-label={preferences.soundEnabled ? 'Ton ausschalten' : 'Ton einschalten'}
        >
          {preferences.soundEnabled ? '🔊' : '🔇'}
        </button>
      </header>

      <div className="practice-stage">
        {config.mode === 'round' && (
          <div className="round-dots" aria-hidden="true">
            {Array.from({ length: config.roundSize }, (_, idx) => {
              const dotState = getRoundDotState(idx, completedCount, roundOutcomes, isAdvancing);
              return (
                <span
                  key={idx}
                  className={`round-dot ${
                    dotState === 'done'
                      ? 'round-dot--done'
                      : dotState === 'revealed'
                        ? 'round-dot--revealed'
                        : dotState === 'current'
                          ? 'round-dot--current'
                          : ''
                  }`}
                />
              );
            })}
          </div>
        )}

        <div className={`companion-speech ${speechToneClass}`}>
          <AnimalCompanion companion={preferences.companion} mood={mood} size={56} />
          <p
            className="companion-speech__bubble"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {speech}
          </p>
        </div>

        {currentTask && (
          <section
            key={wiggleKey}
            className={`task-card ${wiggleKey > 0 && slotStatus === 'gentle' ? 'task-card--gentle-wiggle' : ''}`}
            aria-label="Aktuelle Rechenaufgabe"
          >
            {isReviewCard && (
              <span
                className={`task-card__tag ${reviewReason === 'revealed' ? 'task-card__tag--review' : ''}`}
              >
                {reviewReason === 'revealed'
                  ? '👀 Lösung angesehen · noch mal probieren'
                  : 'Aus deinem Zettelkasten'}
              </span>
            )}

            <div className="task-equation">
              <span>{currentTask.operandA.toLocaleString('de-DE')}</span>
              <span style={{ color: module.accentColor }}>{currentTask.operator}</span>
              <span>{currentTask.operandB.toLocaleString('de-DE')}</span>
              <span>=</span>
            </div>

            <div className="answer-slot-group">
              <div
                ref={answerSlotRef}
                role="textbox"
                aria-readonly="true"
                aria-label={formatAnswerSlotAriaLabel(currentTask, answerInput)}
                tabIndex={0}
                onClick={() => setEditingRemainder(false)}
                className={`answer-slot ${
                  slotStatus === 'correct'
                    ? 'answer-slot--correct'
                    : slotStatus === 'gentle'
                      ? 'answer-slot--gentle'
                      : !editingRemainder
                        ? 'answer-slot--active'
                        : ''
                }`}
              >
                {answerInput !== '' ? (
                  answerInput
                ) : (
                  <span className="answer-slot__placeholder">?</span>
                )}
              </div>

              {currentTask.needsRemainderInput && (
                <>
                  <span className="remainder-label">Rest</span>
                  <div
                    ref={remainderSlotRef}
                    role="textbox"
                    aria-readonly="true"
                    aria-label={`Rest: ${remainderInput !== '' ? remainderInput : '0'}`}
                    tabIndex={0}
                    onClick={() => setEditingRemainder(true)}
                    className={`answer-slot ${
                      slotStatus === 'correct'
                        ? 'answer-slot--correct'
                        : slotStatus === 'gentle'
                          ? 'answer-slot--gentle'
                          : editingRemainder
                            ? 'answer-slot--active'
                            : ''
                    }`}
                    style={{ minInlineSize: '72px' }}
                  >
                    {remainderInput !== '' ? (
                      remainderInput
                    ) : (
                      <span className="answer-slot__placeholder">0</span>
                    )}
                  </div>
                </>
              )}
            </div>

            {showHint && !revealedSolution && (
              <div className="hint-box">{currentTask.hintText}</div>
            )}

            {!revealedSolution && !isAdvancing && tries >= 1 && (
              <div className="help-actions">
                {!showHint && (
                  <button
                    type="button"
                    className="help-btn"
                    onClick={() => setShowHint(true)}
                  >
                    💡 Kleinen Tipp zeigen
                  </button>
                )}
                {tries >= 2 && (
                  <button
                    type="button"
                    className="help-btn"
                    onClick={handleRevealSolution}
                  >
                    👀 Lösung anschauen
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        <div style={{ flex: '0 1 4px' }} />
      </div>

      <MathKeypad
        onDigit={handleDigit}
        onBackspace={handleBackspace}
        onSubmit={handleSubmit}
        disabled={pauseDialogOpen}
        digitsDisabled={isAdvancing || revealedSolution}
        submitDisabled={
          (isAdvancing && !awaitingManualAdvance) ||
          (!revealedSolution && !awaitingManualAdvance && answerInput.trim() === '')
        }
        submitLabel={awaitingManualAdvance || revealedSolution ? 'Weiter' : 'Prüfen'}
        submitButtonRef={submitButtonRef}
        showRemainderToggle={Boolean(
          currentTask?.needsRemainderInput && !revealedSolution && !awaitingManualAdvance,
        )}
        editingRemainder={editingRemainder}
        onToggleRemainder={() => setEditingRemainder((v) => !v)}
      />

      <PauseDialog
        open={pauseDialogOpen}
        companion={preferences.companion}
        moduleTitle={module.title}
        mode={config.mode}
        solvedCount={solvedCount}
        solvedWithoutHintCount={solvedWithoutHintCount}
        hintSolvedCount={hintSolvedCount}
        completedCount={completedCount}
        revealedCount={revealedCount}
        roundSize={config.roundSize}
        onContinue={handleContinueFromPause}
        onPause={handlePauseSession}
        onEnd={handleEndSession}
      />
    </div>
  );
}

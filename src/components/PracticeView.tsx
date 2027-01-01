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
  getCardsByModule,
  getRawModuleSettings,
  saveAttempt,
  saveCard,
  saveModuleSettings,
  saveSession,
} from '../storage/repository';
import { AppPreferences, LeitnerCard, TrainingSession } from '../storage/schema';
import { pickMessage } from '../utils/messages';
import { playCelebrationSound, playCorrectSound, playGentleTryAgainSound } from '../utils/sound';
import { useScrollToTop } from '../utils/useScrollToTop';
import { AnimalCompanion, CompanionMood } from './AnimalCompanion';
import { FireworksOverlay } from './FireworksOverlay';
import { MathKeypad } from './MathKeypad';

interface PracticeViewProps {
  moduleId: string;
  initialConfigOverride?: Record<string, unknown> | null;
  autoStart?: boolean;
  preferences: AppPreferences;
  onToggleSound: () => void;
  onExit: () => void;
  onDataChanged: () => void;
}

type Stage = 'setup' | 'playing' | 'finished';

export function PracticeView({
  moduleId,
  initialConfigOverride,
  autoStart = false,
  preferences,
  onToggleSound,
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

  // Session counters (no visible timer!)
  const [solvedCount, setSolvedCount] = useState(0);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const sessionRef = useRef<TrainingSession | null>(null);
  const recentKeysRef = useRef<string[]>([]);

  // Silent background duration tracker with pause protection on tab switch
  const taskElapsedMsRef = useRef(0);
  const activeStartTsRef = useRef<number | null>(null);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (activeStartTsRef.current !== null) {
          taskElapsedMsRef.current += performance.now() - activeStartTsRef.current;
          activeStartTsRef.current = null;
        }
      } else if (stage === 'playing' && !isAdvancing && activeStartTsRef.current === null) {
        activeStartTsRef.current = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [stage, isAdvancing]);

  const startTaskTimer = useCallback(() => {
    taskElapsedMsRef.current = 0;
    activeStartTsRef.current = performance.now();
  }, []);

  const readElapsedMs = useCallback(() => {
    let total = taskElapsedMsRef.current;
    if (activeStartTsRef.current !== null) {
      total += performance.now() - activeStartTsRef.current;
    }
    return Math.round(total);
  }, []);

  const pickAndLoadNextTask = useCallback(
    (activeConfig: any, activeCards: LeitnerCard[], countSoFar: number) => {
      if (!module) return;
      const { task, fromReview } = selectNextTask(
        module,
        activeConfig,
        activeCards,
        recentKeysRef.current,
      );
      recentKeysRef.current = [...recentKeysRef.current.slice(-6), task.taskKey];
      setCurrentTask(task);
      setIsReviewCard(fromReview);
      setAnswerInput('');
      setRemainderInput('');
      setEditingRemainder(false);
      setTries(0);
      setShowHint(false);
      setRevealedSolution(false);
      setSlotStatus('default');
      setMood('idle');
      setSpeech(pickMessage('ready', countSoFar));
      setIsAdvancing(false);
      startTaskTimer();
    },
    [module, startTaskTimer],
  );

  const beginSession = useCallback(
    async (activeConfig: any, loadedCards: LeitnerCard[]) => {
      if (!module) return;
      await saveModuleSettings(module.id, activeConfig);
      onDataChanged();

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
        firstTryCount: 0,
      };
      sessionRef.current = newSession;
      recentKeysRef.current = [];
      setSolvedCount(0);
      setFirstTryCount(0);
      setStage('playing');
      pickAndLoadNextTask(activeConfig, loadedCards, 0);
    },
    [module, onDataChanged, pickAndLoadNextTask],
  );

  // Load persisted settings and Zettelkasten cards for this module
  useEffect(() => {
    if (!module) return;
    let cancelled = false;
    setConfigLoaded(false);

    void Promise.all([getRawModuleSettings(module.id), getCardsByModule(module.id)]).then(
      ([savedRaw, modCards]) => {
        if (cancelled) return;
        const mergedRaw = initialConfigOverride
          ? { ...(savedRaw ?? {}), ...initialConfigOverride }
          : savedRaw;
        const normalized = module.normalizeConfig(mergedRaw);
        setConfig(normalized);
        setCards(modCards);
        setConfigLoaded(true);

        if (autoStart) {
          void beginSession(normalized, modCards);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [module, initialConfigOverride, autoStart, beginSession]);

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
      if (isAdvancing || revealedSolution) return;
      setSlotStatus('default');
      setMood('thinking');
      if (editingRemainder) {
        setRemainderInput((prev) => (prev.length >= 3 ? prev : prev === '0' ? digit : prev + digit));
      } else {
        setAnswerInput((prev) => (prev.length >= 5 ? prev : prev === '0' ? digit : prev + digit));
      }
    },
    [isAdvancing, revealedSolution, editingRemainder],
  );

  const handleBackspace = useCallback(() => {
    if (isAdvancing || revealedSolution) return;
    setSlotStatus('default');
    if (editingRemainder) {
      setRemainderInput((prev) => prev.slice(0, -1));
    } else {
      setAnswerInput((prev) => prev.slice(0, -1));
    }
  }, [isAdvancing, revealedSolution, editingRemainder]);

  const completeTask = useCallback(
    async (outcome: {
      tries: number;
      usedHint: boolean;
      revealedSolution: boolean;
      responseMs: number;
    }) => {
      if (!currentTask || !sessionRef.current || !config) return;
      setIsAdvancing(true);

      const now = Date.now();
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

      const firstTryClean =
        outcome.tries === 1 && !outcome.usedHint && !outcome.revealedSolution;
      const nextSolved = solvedCount + 1;
      const nextFirstTry = firstTryCount + (firstTryClean ? 1 : 0);
      setSolvedCount(nextSolved);
      setFirstTryCount(nextFirstTry);

      const updatedSession: TrainingSession = {
        ...sessionRef.current,
        endedAt: now,
        solvedCount: nextSolved,
        firstTryCount: nextFirstTry,
      };
      sessionRef.current = updatedSession;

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
          responseMs: outcome.responseMs,
          tags: currentTask.tags,
          timestamp: now,
        }),
      ]);
      onDataChanged();

      const finishedRound = config.mode === 'round' && nextSolved >= config.roundSize;
      const delayMs = outcome.revealedSolution ? 400 : 1050;

      window.setTimeout(() => {
        if (finishedRound) {
          setStage('finished');
          setMood('celebrate');
          setBurstIntensity('celebration');
          setBurstKey((k) => k + 1);
          playCelebrationSound(preferences.soundEnabled);
        } else {
          pickAndLoadNextTask(config, nextCards, nextSolved);
        }
      }, delayMs);
    },
    [
      currentTask,
      config,
      cards,
      solvedCount,
      firstTryCount,
      onDataChanged,
      preferences.soundEnabled,
      pickAndLoadNextTask,
    ],
  );

  const handleSubmit = useCallback(() => {
    if (!currentTask || isAdvancing) return;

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
      setSpeech(pickMessage('correct', solvedCount + nextTries));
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

      if (currentTask.needsRemainderInput && givenAnswer === currentTask.expectedAnswer) {
        setSpeech('Das Ergebnis stimmt schon! Schau dir nur noch einmal den Rest in Ruhe an.');
        setEditingRemainder(true);
        setRemainderInput('');
      } else {
        setSpeech(pickMessage('encourage', nextTries + solvedCount));
        setAnswerInput('');
        setRemainderInput('');
        setEditingRemainder(false);
      }
    }
  }, [
    currentTask,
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
  ]);

  const handleRevealSolution = () => {
    if (!currentTask || isAdvancing) return;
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

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {isAddSub && (
              <>
                <div className="option-group">
                  <span className="option-group__label">Zahlenbereich</span>
                  <div className="chip-row">
                    {([10, 100, 1000] as AddSubRange[]).map((r) => (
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
                </div>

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
              </>
            )}

            {(isMul || isDiv) && (
              <>
                <div className="option-group">
                  <span className="option-group__label">Faktoren-Bereich</span>
                  <div className="chip-row">
                    {([10, 20, 100] as MulDivRange[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`chip ${config.range === r ? 'chip--active' : ''}`}
                        onClick={() => updateConfig({ range: r, focusRow: null })}
                      >
                        bis {r}
                      </button>
                    ))}
                  </div>
                </div>

                {config.range > 10 && (
                  <div className="option-group">
                    <span className="option-group__label">Größe der beiden Faktoren</span>
                    <div className="chip-row">
                      {(
                        [
                          ['one-up-to-10', `Einer bis 10, einer bis ${config.range}`],
                          ['both-large', `Beide bis ${config.range}`],
                        ] as [FactorScope, string][]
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

                {isMul && config.range === 10 && (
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
                  Kleine Runde ({config.roundSize} Aufgaben)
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
                      {sz} Aufgaben
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {dueCount > 0 && (
            <p style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Im Zettelkasten warten {dueCount} bekannte {dueCount === 1 ? 'Aufgabe' : 'Aufgaben'} zur
              sanften Wiederholung.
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
            <h1 style={{ fontSize: '1.6rem', fontWeight: 900 }}>Wunderbar gemacht!</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>
              Du hast {solvedCount} Aufgaben ganz in deinem eigenen Tempo geschafft. Dein Zettelkasten
              hat sich gemerkt, was schon richtig gut lief!
            </p>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void beginSession(config, cards)}
              >
                Noch eine kleine Runde
              </button>
              <button type="button" className="btn-secondary" onClick={() => setStage('setup')}>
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

  return (
    <div className="practice-playing-shell">
      <FireworksOverlay
        burstKey={burstKey}
        intensity={burstIntensity}
        disabled={preferences.reducedMotion}
      />
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={() => setStage('setup')}>
          ← Pause
        </button>
        <span className="top-bar__title" style={{ fontSize: '0.98rem' }}>
          {config.mode === 'free'
            ? solvedCount === 0
              ? 'Freies Üben'
              : `${solvedCount} geschafft`
            : `Aufgabe ${Math.min(solvedCount + 1, config.roundSize)} von ${config.roundSize}`}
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
            {Array.from({ length: config.roundSize }, (_, idx) => (
              <span
                key={idx}
                className={`round-dot ${
                  idx < solvedCount
                    ? 'round-dot--done'
                    : idx === solvedCount
                      ? 'round-dot--current'
                      : ''
                }`}
              />
            ))}
          </div>
        )}

        <div className={`companion-speech ${speechToneClass}`} aria-live="polite">
          <AnimalCompanion companion={preferences.companion} mood={mood} size={56} />
          <p className="companion-speech__bubble">{speech}</p>
        </div>

        {currentTask && (
          <section
            key={wiggleKey}
            className={`task-card ${wiggleKey > 0 && slotStatus === 'gentle' ? 'task-card--gentle-wiggle' : ''}`}
            aria-label="Aktuelle Rechenaufgabe"
          >
            {isReviewCard && (
              <span className="task-card__tag">Aus deinem Zettelkasten</span>
            )}

            <div className="task-equation">
              <span>{currentTask.operandA.toLocaleString('de-DE')}</span>
              <span style={{ color: module.accentColor }}>{currentTask.operator}</span>
              <span>{currentTask.operandB.toLocaleString('de-DE')}</span>
              <span>=</span>
            </div>

            <div className="answer-slot-group">
              <div
                role="textbox"
                aria-readonly="true"
                aria-label="Dein Ergebnis"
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
                    role="textbox"
                    aria-readonly="true"
                    aria-label="Rest"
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
        submitDisabled={isAdvancing || (!revealedSolution && answerInput.trim() === '')}
        submitLabel={revealedSolution ? 'Weiter' : 'Prüfen'}
        showRemainderToggle={Boolean(currentTask?.needsRemainderInput && !revealedSolution)}
        editingRemainder={editingRemainder}
        onToggleRemainder={() => setEditingRemainder((v) => !v)}
      />
    </div>
  );
}

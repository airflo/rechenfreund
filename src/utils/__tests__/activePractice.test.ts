import { describe, expect, it } from 'vitest';
import { ActivePracticeState } from '../../storage/schema';
import { describeActivePracticeProgress, isResumablePracticeState } from '../activePractice';

function buildState(overrides?: Partial<ActivePracticeState>): ActivePracticeState {
  return {
    version: 1,
    moduleId: 'addition',
    config: { range: 100, carryMode: 'mixed', mode: 'round', roundSize: 10 },
    session: {
      id: 'sess-1',
      moduleId: 'addition',
      startedAt: 1000,
      endedAt: 2000,
      mode: 'round',
      configLabel: 'bis 100 · Gemischt · 10 Aufgaben',
      configSnapshot: { range: 100, carryMode: 'mixed', mode: 'round', roundSize: 10 },
      solvedCount: 2,
      firstTryCount: 2,
    },
    currentTask: {
      taskKey: 'addition:12+15:r100',
      moduleId: 'addition',
      operandA: 12,
      operandB: 15,
      operator: '+',
      expectedAnswer: 27,
      needsRemainderInput: false,
      tags: ['range:100', 'carry:no'],
      hintText: 'Tipp',
      difficultyBaseMs: 5000,
    },
    isReviewCard: false,
    solvedCount: 2,
    firstTryCount: 2,
    recentKeys: ['addition:12+15:r100'],
    tries: 0,
    showHint: false,
    revealedSolution: false,
    answerInput: '',
    remainderInput: '',
    taskElapsedMs: 1000,
    updatedAt: 2000,
    paused: true,
    ...overrides,
  };
}

describe('activePractice helpers', () => {
  it('validates resumable round states and rejects completed or unknown-module snapshots', () => {
    expect(isResumablePracticeState(null)).toBe(false);
    expect(isResumablePracticeState(buildState())).toBe(true);
    expect(isResumablePracticeState(buildState({ solvedCount: 10 }))).toBe(false);
    expect(isResumablePracticeState(buildState({ moduleId: 'unknown-module' }))).toBe(false);
  });

  it('describes round progress with "Weiter geht’s bei Aufgabe x von y"', () => {
    const summary = describeActivePracticeProgress(buildState({ solvedCount: 2, paused: true }));
    expect(summary).not.toBeNull();
    expect(summary?.headline).toBe('Weiter geht’s bei Aufgabe 3 von 10');
    expect(summary?.badgeLabel).toBe('Pausierte Runde');
    expect(summary?.detail).toBe('Plusrechnen · bis 100 · Gemischt · 10 Aufgaben');
    expect(summary?.currentStep).toBe(3);
    expect(summary?.totalSteps).toBe(10);
  });

  it('distinguishes reload-recovered active rounds from explicitly paused rounds', () => {
    const summary = describeActivePracticeProgress(buildState({ solvedCount: 0, paused: false }));
    expect(summary?.badgeLabel).toBe('Laufende Runde');
    expect(summary?.headline).toBe('Weiter geht’s bei Aufgabe 1 von 10');
  });

  it('describes free practice progress cleanly for solved and revealed-only sessions', () => {
    const freeState = buildState({
      config: { range: 10, carryMode: 'without', mode: 'free', roundSize: 10 },
      session: {
        id: 'sess-free',
        moduleId: 'addition',
        startedAt: 1000,
        endedAt: 2000,
        mode: 'free',
        configLabel: 'bis 10 · Ohne Übergang · Freies Üben',
        configSnapshot: {},
        solvedCount: 4,
        firstTryCount: 4,
      },
      solvedCount: 4,
      paused: true,
    });

    const summary = describeActivePracticeProgress(freeState);
    expect(summary?.isRound).toBe(false);
    expect(summary?.badgeLabel).toBe('Pausierte Übung');
    expect(summary?.headline).toBe('Weiter geht’s nach 4 gelösten Aufgaben');
    expect(summary?.totalSteps).toBeNull();

    const revealedOnlyFree = buildState({
      config: { range: 10, carryMode: 'without', mode: 'free', roundSize: 10 },
      session: {
        id: 'sess-free-rev',
        moduleId: 'addition',
        startedAt: 1000,
        endedAt: 2000,
        mode: 'free',
        configLabel: 'bis 10 · Freies Üben',
        configSnapshot: {},
        solvedCount: 0,
        completedCount: 1,
        revealedCount: 1,
        firstTryCount: 0,
      },
      solvedCount: 0,
      completedCount: 1,
      revealedCount: 1,
      paused: true,
    });

    const revSummary = describeActivePracticeProgress(revealedOnlyFree);
    expect(revSummary?.headline).toBe('Weiter geht’s beim freien Üben (1 Lösung angesehen)');

    // Round mode uses completedCount for step advancement and completion check
    const roundWithRevealed = buildState({
      solvedCount: 2,
      completedCount: 3,
      revealedCount: 1,
    });
    expect(describeActivePracticeProgress(roundWithRevealed)?.headline).toBe(
      'Weiter geht’s bei Aufgabe 4 von 10',
    );
    expect(isResumablePracticeState(buildState({ solvedCount: 7, completedCount: 10 }))).toBe(
      false,
    );
  });
});

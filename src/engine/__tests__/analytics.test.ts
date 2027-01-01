import { describe, expect, it } from 'vitest';
import { AttemptRecord, LeitnerCard, TrainingSession } from '../../storage/schema';
import {
  computePatternInsights,
  summarizeAttemptOutcomes,
  summarizeBoxesByModule,
  summarizeSessionOutcomes,
} from '../analytics';

function makeAttempt(partial: Partial<AttemptRecord> & { id: string }): AttemptRecord {
  return {
    sessionId: 's1',
    moduleId: 'subtraction',
    taskKey: 'subtraction:42-17:r100',
    prompt: '42 − 17',
    firstTryCorrect: true,
    tries: 1,
    usedHint: false,
    revealedSolution: false,
    responseMs: 4000,
    tags: ['range:100', 'carry:yes'],
    timestamp: Date.now(),
    ...partial,
  };
}

describe('computePatternInsights', () => {
  it('separates strong number ranges from practice-recommended ranges', () => {
    const attempts: AttemptRecord[] = [
      // Strong: subtraction up to 10 without carry (4/4)
      makeAttempt({ id: '1', tags: ['range:10', 'carry:no'], firstTryCorrect: true }),
      makeAttempt({ id: '2', tags: ['range:10', 'carry:no'], firstTryCorrect: true }),
      makeAttempt({ id: '3', tags: ['range:10', 'carry:no'], firstTryCorrect: true }),
      makeAttempt({ id: '4', tags: ['range:10', 'carry:no'], firstTryCorrect: true }),
      // Needs practice: subtraction up to 100 with carry (1/4, incl. 1 revealed)
      makeAttempt({ id: '5', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, tries: 2 }),
      makeAttempt({ id: '6', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, tries: 3, revealedSolution: true }),
      makeAttempt({ id: '7', tags: ['range:100', 'carry:yes'], firstTryCorrect: true }),
      makeAttempt({ id: '8', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, usedHint: true }),
    ];

    const res = computePatternInsights(attempts, 3);
    expect(res.strengths.map((s) => s.id)).toContain('subtraction:r10:without');
    expect(res.strengths[0].label).toBe('Minusrechnen · Zahlenraum bis 10');
    expect(res.practiceNext.map((p) => p.id)).toContain('subtraction:r100:with');
    expect(res.practiceNext[0].label).toBe(
      'Minusrechnen · Zahlenraum bis 100 (mit Zehnerübergang)',
    );
    expect(res.practiceNext[0].suggestedConfig).toEqual({ range: 100, carryMode: 'with' });
    expect(res.practiceNext[0].revealedCount).toBe(1);
  });

  it('maps new zr:* tags and legacy overflow/multiplication tags to Zahlenraum insights', () => {
    const attempts: AttemptRecord[] = [
      // Legacy addition range:10 with carry:yes really belonged to Zahlenraum bis 20
      makeAttempt({
        id: 'add-1',
        moduleId: 'addition',
        tags: ['range:10', 'carry:yes'],
        firstTryCorrect: false,
        tries: 2,
      }),
      makeAttempt({
        id: 'add-2',
        moduleId: 'addition',
        tags: ['zr:20', 'range:20', 'carry:yes'],
        firstTryCorrect: false,
        tries: 2,
      }),
      makeAttempt({
        id: 'add-3',
        moduleId: 'addition',
        tags: ['zr:20', 'range:20', 'carry:yes'],
        firstTryCorrect: true,
      }),
      // Legacy multiplication range:10 + new zr:100 share Einmaleins row insights
      makeAttempt({
        id: 'mul-1',
        moduleId: 'multiplication',
        tags: ['range:10', 'row:7'],
        firstTryCorrect: true,
      }),
      makeAttempt({
        id: 'mul-2',
        moduleId: 'multiplication',
        tags: ['zr:100', 'row:7'],
        firstTryCorrect: true,
      }),
      makeAttempt({
        id: 'mul-3',
        moduleId: 'multiplication',
        tags: ['zr:100', 'row:7'],
        firstTryCorrect: true,
      }),
      // Division zr:1000
      makeAttempt({
        id: 'div-1',
        moduleId: 'division',
        tags: ['zr:1000', 'scope:one-up-to-10', 'remainder:enabled'],
        firstTryCorrect: false,
        tries: 2,
      }),
      makeAttempt({
        id: 'div-2',
        moduleId: 'division',
        tags: ['zr:1000', 'scope:one-up-to-10', 'remainder:enabled'],
        firstTryCorrect: false,
        tries: 2,
      }),
      makeAttempt({
        id: 'div-3',
        moduleId: 'division',
        tags: ['zr:1000', 'scope:one-up-to-10', 'remainder:enabled'],
        firstTryCorrect: false,
        tries: 2,
      }),
    ];

    const res = computePatternInsights(attempts, 3);
    const add20 = res.practiceNext.find((p) => p.id === 'addition:r20:with');
    expect(add20).toBeDefined();
    expect(add20?.label).toBe('Plusrechnen · Zahlenraum bis 20 (mit Zehnerübergang)');
    expect(add20?.suggestedConfig).toEqual({ range: 20, carryMode: 'with' });

    const row7 = res.strengths.find((s) => s.id === 'multiplication:row:7');
    expect(row7).toBeDefined();
    expect(row7?.label).toBe('Einmaleins: 7er-Reihe');
    expect(row7?.suggestedConfig).toEqual({
      range: 100,
      rangeModel: 'zahlenraum',
      focusRow: 7,
    });

    const div1000 = res.practiceNext.find((p) => p.id === 'division:r1000:one-up-to-10:rem');
    expect(div1000).toBeDefined();
    expect(div1000?.label).toBe('Geteiltrechnen · Zahlenraum bis 1.000 (mit Rest)');
    expect(div1000?.suggestedConfig).toEqual({
      range: 1000,
      rangeModel: 'zahlenraum',
      factorScope: 'one-up-to-10',
      remainderMode: 'with-remainder',
    });
  });
});

describe('outcome breakdown & backwards compatibility', () => {
  it('separates self-solved, hint-solved, and revealed-solution attempts without counting revealed solutions as solved', () => {
    const attempts: AttemptRecord[] = [
      makeAttempt({ id: 'a1', usedHint: false, revealedSolution: false }), // legacy without outcome
      makeAttempt({ id: 'a2', usedHint: true, revealedSolution: false }), // legacy hint
      makeAttempt({ id: 'a3', usedHint: true, revealedSolution: true }), // revealed beats hint
      makeAttempt({ id: 'a4', usedHint: false, revealedSolution: true, outcome: 'revealed-solution' }),
      makeAttempt({ id: 'a5', usedHint: false, revealedSolution: false, outcome: 'solved' }),
    ];

    const breakdown = summarizeAttemptOutcomes(attempts);
    expect(breakdown).toEqual({
      totalAttempts: 5,
      solvedTotal: 3,
      solvedWithoutHint: 2,
      solvedWithHint: 1,
      revealedSolution: 2,
    });
  });

  it('derives accurate breakdown for legacy sessions using their saved attempts and preserves legacy fallback', () => {
    const legacySession: TrainingSession = {
      id: 'legacy-1',
      moduleId: 'multiplication',
      startedAt: 1000,
      endedAt: 2000,
      mode: 'free',
      configLabel: 'bis 10',
      configSnapshot: {},
      solvedCount: 2, // legacy bug counted revealed solution too
      firstTryCount: 1,
    };
    const legacyAttempts: AttemptRecord[] = [
      makeAttempt({ id: 'la1', sessionId: 'legacy-1', moduleId: 'multiplication', usedHint: false, revealedSolution: false }),
      makeAttempt({ id: 'la2', sessionId: 'legacy-1', moduleId: 'multiplication', usedHint: false, revealedSolution: true }),
    ];

    expect(summarizeSessionOutcomes(legacySession, legacyAttempts)).toEqual({
      totalAttempts: 2,
      solvedTotal: 1,
      solvedWithoutHint: 1,
      solvedWithHint: 0,
      revealedSolution: 1,
    });

    // Without attempts, legacy session still degrades gracefully without crashing
    expect(summarizeSessionOutcomes(legacySession)).toEqual({
      totalAttempts: 2,
      solvedTotal: 2,
      solvedWithoutHint: 2,
      solvedWithHint: 0,
      revealedSolution: 0,
    });
  });

  it('tracks revealed-only and last-revealed cards in Zettelkasten box summaries', () => {
    const cards: LeitnerCard[] = [
      {
        taskKey: 'multiplication:3x5:r10',
        moduleId: 'multiplication',
        box: 1,
        nextDueAt: 2000,
        seenCount: 1,
        firstTryCount: 0,
        solvedCount: 0,
        revealedCount: 1,
        lastOutcome: 'revealed-solution',
        lastResponseMs: 5000,
        avgResponseMs: 5000,
        lastSeenAt: 1000,
        tags: ['range:10'],
      },
      {
        // Legacy card without new optional fields
        taskKey: 'multiplication:2x4:r10',
        moduleId: 'multiplication',
        box: 3,
        nextDueAt: 99999,
        seenCount: 2,
        firstTryCount: 2,
        lastResponseMs: 2500,
        avgResponseMs: 2500,
        lastSeenAt: 1000,
        tags: ['range:10'],
      },
    ];

    const summaries = summarizeBoxesByModule(cards);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].totalCards).toBe(2);
    expect(summaries[0].boxes).toEqual([1, 0, 1, 0, 0]);
    expect(summaries[0].lastRevealedCards).toBe(1);
    expect(summaries[0].revealedOnlyCards).toBe(1);
  });
});

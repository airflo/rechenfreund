import { describe, expect, it } from 'vitest';
import { summarizeBoxesByModule } from '../../engine/analytics';
import { classifyCardOutcome } from '../../engine/leitner';
import { LeitnerCard } from '../../storage/schema';
import { formatOutcomeBreakdown, formatZettelkastenSummary } from '../outcomeLabels';

function makeCard(partial: Partial<LeitnerCard> & { taskKey: string }): LeitnerCard {
  return {
    moduleId: 'multiplication',
    box: 1,
    nextDueAt: 1000,
    seenCount: 1,
    firstTryCount: 0,
    lastResponseMs: 3000,
    avgResponseMs: 3000,
    lastSeenAt: 1000,
    tags: ['zr:100'],
    ...partial,
  };
}

describe('formatOutcomeBreakdown & consistent card classification', () => {
  it('formats all non-zero disjoint categories without lumping hint-solved into self-solved', () => {
    expect(
      formatOutcomeBreakdown({ solvedWithoutHint: 0, solvedWithHint: 1, revealedSolution: 1 }),
    ).toBe('1 mit Tipp gelöst · 1 Lösung angesehen');

    expect(
      formatOutcomeBreakdown({ solvedWithoutHint: 2, solvedWithHint: 1, revealedSolution: 2 }),
    ).toBe('2 selbst gelöst · 1 mit Tipp gelöst · 2 Lösungen angesehen');

    expect(
      formatOutcomeBreakdown({ solvedWithoutHint: 0, solvedWithHint: 0, revealedSolution: 0 }),
    ).toBe('0 Aufgaben');

    expect(
      formatOutcomeBreakdown(
        { solvedWithoutHint: 0, solvedWithHint: 0, revealedSolution: 0 },
        'Freies Üben',
      ),
    ).toBe('Freies Üben');
  });

  it('formats Zettelkasten summaries with "bekannte Aufgabe(n)" instead of "Karte(n)"', () => {
    expect(
      formatZettelkastenSummary({ solvedWithoutHint: 1, solvedWithHint: 0, revealedSolution: 0 }),
    ).toBe('1 bekannte Aufgabe (1 selbst gelöst)');

    expect(
      formatZettelkastenSummary({ solvedWithoutHint: 1, solvedWithHint: 1, revealedSolution: 1 }),
    ).toBe('3 bekannte Aufgaben (1 selbst gelöst · 1 mit Tipp gelöst · 1 Lösung angesehen)');

    expect(
      formatZettelkastenSummary({ solvedWithoutHint: 27, solvedWithHint: 0, revealedSolution: 0 }),
    ).toBe('27 bekannte Aufgaben (27 selbst gelöst)');
  });

  it('classifies cards into the same three disjoint categories and keeps sums consistent', () => {
    const cards: LeitnerCard[] = [
      makeCard({
        taskKey: 'mul:2x3',
        box: 2,
        solvedCount: 1,
        hintSolvedCount: 0,
        revealedCount: 0,
        lastOutcome: 'solved',
      }),
      makeCard({
        taskKey: 'mul:4x7',
        box: 1,
        solvedCount: 1,
        hintSolvedCount: 1,
        revealedCount: 0,
        lastOutcome: 'solved-with-hint',
      }),
      makeCard({
        taskKey: 'mul:8x9',
        box: 1,
        solvedCount: 0,
        hintSolvedCount: 0,
        revealedCount: 1,
        lastOutcome: 'revealed-solution',
      }),
      // Legacy card without lastOutcome/hintSolvedCount/revealedCount
      makeCard({
        taskKey: 'mul:5x5',
        box: 4,
        firstTryCount: 2,
        seenCount: 2,
      }),
    ];

    expect(cards.map(classifyCardOutcome)).toEqual([
      'solved',
      'solved-with-hint',
      'revealed-solution',
      'solved',
    ]);

    const [summary] = summarizeBoxesByModule(cards);
    expect(summary.totalCards).toBe(4);
    expect(summary.solvedWithoutHintCards).toBe(2);
    expect(summary.solvedWithHintCards).toBe(1);
    expect(summary.revealedCards).toBe(1);
    expect(
      summary.solvedWithoutHintCards + summary.solvedWithHintCards + summary.revealedCards,
    ).toBe(summary.totalCards);
  });
});

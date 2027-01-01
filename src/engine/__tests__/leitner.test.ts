import { describe, expect, it } from 'vitest';
import { additionModule } from '../../modules/practice/addition';
import { PracticeTask } from '../../modules/types';
import { isRevealedOnlyCard, selectNextTask, updateLeitnerCard } from '../leitner';

const sampleTask: PracticeTask = {
  taskKey: 'addition:7+5:zr20',
  moduleId: 'addition',
  operandA: 7,
  operandB: 5,
  operator: '+',
  expectedAnswer: 12,
  needsRemainderInput: false,
  tags: ['zr:20', 'range:20', 'carry:yes'],
  hintText: 'Tipp',
  difficultyBaseMs: 9000,
};

describe('Leitner Zettelkasten engine', () => {
  it('promotes a fluent first-try card step by step up to box 5', () => {
    let card = updateLeitnerCard(undefined, {
      task: sampleTask,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 3200,
      now: 1000,
    });
    expect(card.box).toBe(2);

    card = updateLeitnerCard(card, {
      task: sampleTask,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 2800,
      now: 2000,
    });
    expect(card.box).toBe(3);

    card = updateLeitnerCard(card, {
      task: sampleTask,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 2500,
      now: 3000,
    });
    expect(card.box).toBe(4);

    card = updateLeitnerCard(card, {
      task: sampleTask,
      tries: 1,
      usedHint: false,
      revealedSolution: false,
      responseMs: 2000,
      now: 4000,
    });
    expect(card.box).toBe(5);
  });

  it('keeps a slow-but-correct card from jumping too quickly so it gets gently reinforced', () => {
    const box3 = updateLeitnerCard(
      {
        taskKey: sampleTask.taskKey,
        moduleId: 'addition',
        box: 3,
        nextDueAt: 0,
        seenCount: 2,
        firstTryCount: 2,
        lastResponseMs: 4000,
        avgResponseMs: 4000,
        lastSeenAt: 0,
        tags: sampleTask.tags,
      },
      {
        task: sampleTask,
        tries: 1,
        usedHint: false,
        revealedSolution: false,
        responseMs: 18000, // slower than difficultyBaseMs (9000)
        now: 5000,
      },
    );
    expect(box3.box).toBe(3);
  });

  it('moves cards back to box 1 when solution was revealed or >= 3 tries needed', () => {
    const demoted = updateLeitnerCard(
      {
        taskKey: sampleTask.taskKey,
        moduleId: 'addition',
        box: 4,
        nextDueAt: 0,
        seenCount: 4,
        firstTryCount: 4,
        lastResponseMs: 3000,
        avgResponseMs: 3000,
        lastSeenAt: 0,
        tags: sampleTask.tags,
      },
      {
        task: sampleTask,
        tries: 2,
        usedHint: true,
        revealedSolution: true,
        responseMs: 12000,
        now: 6000,
      },
    );
    expect(demoted.box).toBe(1);
    expect(demoted.lastOutcome).toBe('revealed-solution');
    expect(demoted.revealedCount).toBe(1);
    // Preserves legacy card's prior solved count instead of losing it
    expect(demoted.solvedCount).toBe(4);
    expect(isRevealedOnlyCard(demoted)).toBe(false);
  });

  it('marks newly revealed-solution cards as revealed-only for repetition and clears that flag once solved', () => {
    const revealedCard = updateLeitnerCard(undefined, {
      task: sampleTask,
      tries: 2,
      usedHint: false,
      revealedSolution: true,
      responseMs: 9000,
      now: 1000,
    });
    expect(revealedCard.box).toBe(1);
    expect(revealedCard.solvedCount).toBe(0);
    expect(revealedCard.revealedCount).toBe(1);
    expect(revealedCard.lastOutcome).toBe('revealed-solution');
    expect(isRevealedOnlyCard(revealedCard)).toBe(true);

    const cfg = additionModule.normalizeConfig({ range: 20, carryMode: 'with' });
    const replayed = selectNextTask(
      additionModule,
      cfg,
      [revealedCard],
      [],
      revealedCard.nextDueAt + 1000,
      () => 0.1,
    );
    expect(replayed.fromReview).toBe(true);
    expect(replayed.reviewReason).toBe('revealed');

    const solvedWithHint = updateLeitnerCard(revealedCard, {
      task: sampleTask,
      tries: 2,
      usedHint: true,
      revealedSolution: false,
      responseMs: 5000,
      now: 5000,
    });
    expect(solvedWithHint.solvedCount).toBe(1);
    expect(solvedWithHint.hintSolvedCount).toBe(1);
    expect(solvedWithHint.revealedCount).toBe(1);
    expect(solvedWithHint.lastOutcome).toBe('solved-with-hint');
    expect(isRevealedOnlyCard(solvedWithHint)).toBe(false);
  });

  it('replays due matching Zettelkasten cards without repeating immediately', () => {
    const card = updateLeitnerCard(undefined, {
      task: sampleTask,
      tries: 3,
      usedHint: false,
      revealedSolution: false,
      responseMs: 9000,
      now: 1000,
    });
    const cfg = additionModule.normalizeConfig({ range: 20, carryMode: 'with' });

    // Eligible when not in recentKeys and rng < 0.45
    const picked = selectNextTask(additionModule, cfg, [card], [], card.nextDueAt + 1000, () => 0.1);
    expect(picked.fromReview).toBe(true);
    expect(picked.reviewReason).toBe('due');
    expect(picked.task.taskKey).toBe(sampleTask.taskKey);

    // Skipped if just shown
    const skipped = selectNextTask(
      additionModule,
      cfg,
      [card],
      [sampleTask.taskKey],
      card.nextDueAt + 1000,
      () => 0.1,
    );
    expect(skipped.task.taskKey).not.toBe(sampleTask.taskKey);
  });
});

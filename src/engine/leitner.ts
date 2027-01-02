import { PracticeModuleDefinition, PracticeTask } from '../modules/types';
import { AttemptOutcomeKind, classifyAttemptOutcome, LeitnerCard } from '../storage/schema';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Gentle spaced repetition intervals per Zettelkasten box (1 = practice soon, 5 = mastered).
 */
export const BOX_INTERVAL_MS: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 2 * MINUTE,
  2: 4 * HOUR,
  3: 2 * DAY,
  4: 6 * DAY,
  5: 18 * DAY,
};

export interface AttemptOutcome {
  task: PracticeTask;
  tries: number;
  usedHint: boolean;
  revealedSolution: boolean;
  responseMs: number;
  now?: number;
}

/**
 * Returns true if this Zettelkasten card has only ever had its solution revealed
 * and has never been solved independently yet.
 * Legacy cards without revealedCount/solvedCount return false so old progress is preserved.
 */
export function isRevealedOnlyCard(card: LeitnerCard): boolean {
  return (card.revealedCount ?? 0) > 0 && (card.solvedCount ?? 0) === 0;
}

/**
 * Classifies a Zettelkasten card into the three uniform outcome categories:
 * - 'solved' ("selbst gelöst")
 * - 'solved-with-hint' ("mit Tipp gelöst")
 * - 'revealed-solution' ("Lösung angesehen")
 */
export function classifyCardOutcome(card: LeitnerCard): AttemptOutcomeKind {
  if (card.lastOutcome) return card.lastOutcome;
  if (isRevealedOnlyCard(card)) return 'revealed-solution';
  if ((card.hintSolvedCount ?? 0) > 0 && (card.solvedCount ?? 0) <= (card.hintSolvedCount ?? 0)) {
    return 'solved-with-hint';
  }
  return 'solved';
}

/**
 * Updates a Zettelkasten card based on accuracy, retries, hints, and silent thinking duration.
 * Never punishes harshly: slow-but-correct first attempts still stabilize gently.
 * Cards whose solution was revealed stay in box 1 for repetition without incrementing solvedCount.
 */
export function updateLeitnerCard(existing: LeitnerCard | undefined, outcome: AttemptOutcome): LeitnerCard {
  const now = outcome.now ?? Date.now();
  const prevBox: 1 | 2 | 3 | 4 | 5 = existing?.box ?? 1;
  const outcomeKind = classifyAttemptOutcome(outcome);
  const firstTryClean = outcome.tries === 1 && outcomeKind === 'solved';
  const isFluent = outcome.responseMs <= outcome.task.difficultyBaseMs;

  let nextBox: 1 | 2 | 3 | 4 | 5;
  if (outcomeKind === 'revealed-solution' || outcome.tries >= 3) {
    nextBox = 1;
  } else if (outcome.tries === 2 || outcomeKind === 'solved-with-hint') {
    nextBox = prevBox >= 3 ? 2 : 1;
  } else if (firstTryClean && isFluent) {
    nextBox = Math.min(5, prevBox + 1) as 1 | 2 | 3 | 4 | 5;
  } else {
    // Correct on first try, but took longer: promote gently from box 1 -> 2, otherwise keep box steady
    nextBox = prevBox === 1 ? 2 : prevBox;
  }

  const prevSeen = existing?.seenCount ?? 0;
  // Backwards-compatible fallback for legacy cards created before solvedCount existed
  const prevSolved =
    existing?.solvedCount ??
    (existing ? Math.max(existing.firstTryCount, existing.box >= 2 ? existing.seenCount : 0) : 0);
  const prevHintSolved = existing?.hintSolvedCount ?? 0;
  const prevRevealed = existing?.revealedCount ?? 0;

  const prevAvg = existing?.avgResponseMs ?? outcome.responseMs;
  const clampedMs = Math.max(400, Math.min(outcome.responseMs, 120_000));
  const avgResponseMs =
    prevSeen === 0 ? clampedMs : Math.round((prevAvg * prevSeen + clampedMs) / (prevSeen + 1));

  return {
    taskKey: outcome.task.taskKey,
    moduleId: outcome.task.moduleId,
    box: nextBox,
    nextDueAt: now + BOX_INTERVAL_MS[nextBox],
    seenCount: prevSeen + 1,
    firstTryCount: (existing?.firstTryCount ?? 0) + (firstTryClean ? 1 : 0),
    solvedCount: prevSolved + (outcomeKind === 'revealed-solution' ? 0 : 1),
    hintSolvedCount: prevHintSolved + (outcomeKind === 'solved-with-hint' ? 1 : 0),
    revealedCount: prevRevealed + (outcomeKind === 'revealed-solution' ? 1 : 0),
    lastOutcome: outcomeKind,
    lastResponseMs: clampedMs,
    avgResponseMs,
    lastSeenAt: now,
    tags: outcome.task.tags,
    taskPayload: {
      operandA: outcome.task.operandA,
      operandB: outcome.task.operandB,
      operator: outcome.task.operator,
      expectedAnswer: outcome.task.expectedAnswer,
      expectedRemainder: outcome.task.expectedRemainder,
      needsRemainderInput: outcome.task.needsRemainderInput,
      difficultyBaseMs: outcome.task.difficultyBaseMs,
    },
  };
}

/**
 * Picks the next task by gently interleaving due Zettelkasten cards (~45%)
 * with fresh tasks (~55%) while preventing immediate repeats.
 */
export function selectNextTask<TConfig extends { mode: 'round' | 'free'; roundSize: 8 | 10 | 12 }>(
  module: PracticeModuleDefinition<TConfig>,
  config: TConfig,
  moduleCards: LeitnerCard[],
  recentTaskKeys: string[],
  now = Date.now(),
  rng: () => number = Math.random,
): { task: PracticeTask; fromReview: boolean; reviewReason: 'due' | 'revealed' | null; box: number | null } {
  const recentSet = new Set(recentTaskKeys.slice(-4));

  const eligibleDueCards = moduleCards
    .filter(
      (card) =>
        card.taskPayload &&
        card.nextDueAt <= now &&
        !recentSet.has(card.taskKey) &&
        module.matchesConfig(card.tags, config),
    )
    .sort((a, b) => {
      if (a.box !== b.box) return a.box - b.box;
      return a.nextDueAt - b.nextDueAt;
    });

  // Also allow picking a box-1 card from the current session after at least 2 other tasks
  const lastTwo = new Set(recentTaskKeys.slice(-2));
  const urgentCards = moduleCards
    .filter(
      (card) =>
        card.box === 1 &&
        card.taskPayload &&
        !lastTwo.has(card.taskKey) &&
        module.matchesConfig(card.tags, config),
    )
    .sort((a, b) => a.lastSeenAt - b.lastSeenAt);

  const reviewCandidates = eligibleDueCards.length > 0 ? eligibleDueCards : urgentCards;

  if (reviewCandidates.length > 0 && rng() < 0.45) {
    const pick = reviewCandidates[0];
    const p = pick.taskPayload!;
    const task: PracticeTask = {
      taskKey: pick.taskKey,
      moduleId: module.id,
      operandA: p.operandA,
      operandB: p.operandB,
      operator: p.operator,
      expectedAnswer: p.expectedAnswer,
      expectedRemainder: p.expectedRemainder,
      needsRemainderInput: p.needsRemainderInput,
      tags: pick.tags,
      difficultyBaseMs: p.difficultyBaseMs,
      hintText: module.buildHint({
        operandA: p.operandA,
        operandB: p.operandB,
        operator: p.operator,
        expectedAnswer: p.expectedAnswer,
        expectedRemainder: p.expectedRemainder,
      }),
    };
    const reviewReason: 'due' | 'revealed' =
      pick.lastOutcome === 'revealed-solution' ? 'revealed' : 'due';
    return { task, fromReview: true, reviewReason, box: pick.box };
  }

  // Generate a fresh task avoiding recent duplicates
  let fresh = module.generateTask(config, rng);
  for (let i = 0; i < 12 && recentSet.has(fresh.taskKey); i++) {
    fresh = module.generateTask(config, rng);
  }
  const existing = moduleCards.find((c) => c.taskKey === fresh.taskKey);
  return { task: fresh, fromReview: false, reviewReason: null, box: existing?.box ?? null };
}

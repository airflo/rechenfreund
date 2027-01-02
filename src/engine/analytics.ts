import { getModuleTitle } from '../modules/registry';
import {
  AttemptRecord,
  classifyAttemptOutcome,
  LeitnerCard,
  TrainingSession,
} from '../storage/schema';
import { classifyCardOutcome, isRevealedOnlyCard } from './leitner';

export interface AttemptOutcomeBreakdown {
  totalAttempts: number;
  /** Independently solved tasks (solvedWithoutHint + solvedWithHint; excludes revealed solutions) */
  solvedTotal: number;
  solvedWithoutHint: number;
  solvedWithHint: number;
  revealedSolution: number;
}

export interface PatternInsight {
  id: string;
  moduleId: string;
  label: string;
  attemptCount: number;
  revealedCount: number;
  firstTryRate: number; // 0..1
  avgResponseMs: number;
  status: 'strong' | 'growing' | 'practice';
  /** Suggested module config override so user can tap "Direkt üben" */
  suggestedConfig: Record<string, unknown>;
}

export interface ModuleBoxSummary {
  moduleId: string;
  title: string;
  boxes: [number, number, number, number, number];
  totalCards: number;
  /** Cards classified as "selbst gelöst" */
  solvedWithoutHintCards: number;
  /** Cards classified as "mit Tipp gelöst" */
  solvedWithHintCards: number;
  /** Cards classified as "Lösung angesehen" */
  revealedCards: number;
  /** Cards currently queued in Fach 1 whose last interaction was viewing the solution */
  lastRevealedCards: number;
  /** Cards that have only ever had their solution revealed and were never solved yet */
  revealedOnlyCards: number;
}

/**
 * Classifies saved attempt records into "selbst gelöst", "mit Tipp gelöst", and "Lösung angesehen".
 * Works seamlessly for both new and legacy AttemptRecords.
 */
export function summarizeAttemptOutcomes(attempts: AttemptRecord[]): AttemptOutcomeBreakdown {
  let solvedWithoutHint = 0;
  let solvedWithHint = 0;
  let revealedSolution = 0;

  for (const attempt of attempts) {
    const kind = classifyAttemptOutcome(attempt);
    if (kind === 'revealed-solution') {
      revealedSolution += 1;
    } else if (kind === 'solved-with-hint') {
      solvedWithHint += 1;
    } else {
      solvedWithoutHint += 1;
    }
  }

  return {
    totalAttempts: attempts.length,
    solvedTotal: solvedWithoutHint + solvedWithHint,
    solvedWithoutHint,
    solvedWithHint,
    revealedSolution,
  };
}

/**
 * Returns an honest breakdown for a training session, staying backwards-compatible
 * with legacy sessions created before revealedCount / hintSolvedCount were stored.
 */
export function summarizeSessionOutcomes(
  session: TrainingSession,
  sessionAttempts?: AttemptRecord[],
): AttemptOutcomeBreakdown {
  if (
    session.revealedCount !== undefined ||
    session.hintSolvedCount !== undefined ||
    session.solvedWithoutHintCount !== undefined
  ) {
    const revealedSolution = session.revealedCount ?? 0;
    const solvedWithHint = session.hintSolvedCount ?? 0;
    const solvedWithoutHint =
      session.solvedWithoutHintCount ?? Math.max(0, session.solvedCount - solvedWithHint);
    const solvedTotal = solvedWithoutHint + solvedWithHint;
    return {
      totalAttempts: session.completedCount ?? solvedTotal + revealedSolution,
      solvedTotal,
      solvedWithoutHint,
      solvedWithHint,
      revealedSolution,
    };
  }

  if (sessionAttempts && sessionAttempts.length > 0) {
    return summarizeAttemptOutcomes(sessionAttempts);
  }

  return {
    totalAttempts: session.solvedCount,
    solvedTotal: session.solvedCount,
    solvedWithoutHint: session.solvedCount,
    solvedWithHint: 0,
    revealedSolution: 0,
  };
}

interface PatternBucket {
  id: string;
  moduleId: string;
  label: string;
  suggestedConfig: Record<string, unknown>;
  attempts: AttemptRecord[];
}

function describePatternFromAttempt(attempt: AttemptRecord): {
  id: string;
  label: string;
  suggestedConfig: Record<string, unknown>;
}[] {
  const results: { id: string; label: string; suggestedConfig: Record<string, unknown> }[] = [];
  const tags = attempt.tags;
  const zrTag = tags.find((t) => t.startsWith('zr:'));
  const legacyRangeTag = tags.find((t) => t.startsWith('range:'));
  const zrNum = zrTag ? Number(zrTag.split(':')[1]) : null;
  const legacyNum = legacyRangeTag ? Number(legacyRangeTag.split(':')[1]) : null;
  const modTitle = getModuleTitle(attempt.moduleId);

  if (attempt.moduleId === 'addition' || attempt.moduleId === 'subtraction') {
    const carryYes = tags.includes('carry:yes');
    const carryNo = tags.includes('carry:no');
    const effectiveRange =
      zrNum ?? (legacyNum === 10 && carryYes ? 20 : legacyNum);
    if (effectiveRange && (carryYes || carryNo)) {
      const carryLabel = carryYes ? 'mit Zehnerübergang' : 'ohne Zehnerübergang';
      const label =
        effectiveRange === 10
          ? `${modTitle} · Zahlenraum bis 10`
          : `${modTitle} · Zahlenraum bis ${effectiveRange.toLocaleString('de-DE')} (${carryLabel})`;
      results.push({
        id: `${attempt.moduleId}:r${effectiveRange}:${carryYes ? 'with' : 'without'}`,
        label,
        suggestedConfig: {
          range: effectiveRange,
          carryMode: effectiveRange === 10 ? 'without' : carryYes ? 'with' : 'without',
        },
      });
    }
  } else if (attempt.moduleId === 'multiplication') {
    const scope = tags.includes('scope:both-large') ? 'both-large' : 'one-up-to-10';
    const effectiveRange =
      zrNum ??
      (legacyNum === 10
        ? 100
        : legacyNum === 20
          ? 1000
          : legacyNum === 100
            ? scope === 'both-large'
              ? 10000
              : 1000
            : legacyNum);
    if (effectiveRange === 100) {
      const rowTags = tags.filter((t) => t.startsWith('row:'));
      for (const rt of rowTags) {
        const row = Number(rt.split(':')[1]);
        if (row >= 2 && row <= 10) {
          results.push({
            id: `multiplication:row:${row}`,
            label: `Einmaleins: ${row}er-Reihe`,
            suggestedConfig: { range: 100, rangeModel: 'zahlenraum', focusRow: row },
          });
        }
      }
    } else if (effectiveRange) {
      const scopeText =
        scope === 'one-up-to-10' ? 'ein Faktor bis 10' : 'beide Faktoren größer';
      results.push({
        id: `multiplication:r${effectiveRange}:${scope}`,
        label: `Malrechnen · Zahlenraum bis ${effectiveRange.toLocaleString('de-DE')} (${scopeText})`,
        suggestedConfig: {
          range: effectiveRange,
          rangeModel: 'zahlenraum',
          factorScope: scope,
          focusRow: null,
        },
      });
    }
  } else if (attempt.moduleId === 'division') {
    const remEnabled = tags.includes('remainder:enabled');
    const scope = tags.includes('scope:both-large') ? 'both-large' : 'one-up-to-10';
    const effectiveRange =
      zrNum ??
      (legacyNum === 10
        ? 100
        : legacyNum === 20
          ? 1000
          : legacyNum === 100
            ? scope === 'both-large'
              ? 10000
              : 1000
            : legacyNum);
    if (effectiveRange) {
      const remLabel = remEnabled ? 'mit Rest' : 'ohne Rest';
      results.push({
        id: `division:r${effectiveRange}:${scope}:${remEnabled ? 'rem' : 'exact'}`,
        label: `Geteiltrechnen · Zahlenraum bis ${effectiveRange.toLocaleString('de-DE')} (${remLabel})`,
        suggestedConfig: {
          range: effectiveRange,
          rangeModel: 'zahlenraum',
          factorScope: scope,
          remainderMode: remEnabled ? 'with-remainder' : 'exact',
        },
      });
    }
  }

  return results;
}

/**
 * Analyzes saved attempts to gently surface strengths and helpful next practice areas.
 */
export function computePatternInsights(attempts: AttemptRecord[], minSamples = 3): {
  strengths: PatternInsight[];
  practiceNext: PatternInsight[];
  growing: PatternInsight[];
} {
  const buckets = new Map<string, PatternBucket>();

  for (const attempt of attempts) {
    const descriptors = describePatternFromAttempt(attempt);
    for (const desc of descriptors) {
      let bucket = buckets.get(desc.id);
      if (!bucket) {
        bucket = {
          id: desc.id,
          moduleId: attempt.moduleId,
          label: desc.label,
          suggestedConfig: desc.suggestedConfig,
          attempts: [],
        };
        buckets.set(desc.id, bucket);
      }
      bucket.attempts.push(attempt);
    }
  }

  const insights: PatternInsight[] = [];

  for (const bucket of buckets.values()) {
    if (bucket.attempts.length < minSamples) continue;

    // Weight recent attempts slightly higher by looking at the latest 25 attempts per bucket
    const recent = [...bucket.attempts]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 25);

    const cleanFirstTry = recent.filter(
      (a) => a.firstTryCorrect && classifyAttemptOutcome(a) === 'solved',
    ).length;
    const revealedCount = recent.filter(
      (a) => classifyAttemptOutcome(a) === 'revealed-solution',
    ).length;
    const firstTryRate = cleanFirstTry / recent.length;
    const avgResponseMs = Math.round(
      recent.reduce((sum, a) => sum + a.responseMs, 0) / recent.length,
    );

    let status: PatternInsight['status'];
    if (firstTryRate >= 0.8) {
      status = 'strong';
    } else if (firstTryRate < 0.65) {
      status = 'practice';
    } else {
      status = 'growing';
    }

    insights.push({
      id: bucket.id,
      moduleId: bucket.moduleId,
      label: bucket.label,
      attemptCount: recent.length,
      revealedCount,
      firstTryRate,
      avgResponseMs,
      status,
      suggestedConfig: bucket.suggestedConfig,
    });
  }

  const strengths = insights
    .filter((i) => i.status === 'strong')
    .sort((a, b) => b.firstTryRate - a.firstTryRate || b.attemptCount - a.attemptCount);

  const practiceNext = insights
    .filter((i) => i.status === 'practice')
    .sort((a, b) => a.firstTryRate - b.firstTryRate || b.attemptCount - a.attemptCount);

  const growing = insights
    .filter((i) => i.status === 'growing')
    .sort((a, b) => b.attemptCount - a.attemptCount);

  return { strengths, practiceNext, growing };
}

export function summarizeBoxesByModule(cards: LeitnerCard[]): ModuleBoxSummary[] {
  const byModule = new Map<
    string,
    {
      boxes: [number, number, number, number, number];
      solvedWithoutHintCards: number;
      solvedWithHintCards: number;
      revealedCards: number;
      lastRevealedCards: number;
      revealedOnlyCards: number;
    }
  >();

  for (const card of cards) {
    let entry = byModule.get(card.moduleId);
    if (!entry) {
      entry = {
        boxes: [0, 0, 0, 0, 0],
        solvedWithoutHintCards: 0,
        solvedWithHintCards: 0,
        revealedCards: 0,
        lastRevealedCards: 0,
        revealedOnlyCards: 0,
      };
      byModule.set(card.moduleId, entry);
    }
    entry.boxes[card.box - 1] += 1;
    const kind = classifyCardOutcome(card);
    if (kind === 'revealed-solution') {
      entry.revealedCards += 1;
    } else if (kind === 'solved-with-hint') {
      entry.solvedWithHintCards += 1;
    } else {
      entry.solvedWithoutHintCards += 1;
    }
    if (card.lastOutcome === 'revealed-solution') {
      entry.lastRevealedCards += 1;
    }
    if (isRevealedOnlyCard(card)) {
      entry.revealedOnlyCards += 1;
    }
  }

  return Array.from(byModule.entries()).map(([moduleId, entry]) => ({
    moduleId,
    title: getModuleTitle(moduleId),
    boxes: entry.boxes,
    totalCards: entry.boxes.reduce((a, b) => a + b, 0),
    solvedWithoutHintCards: entry.solvedWithoutHintCards,
    solvedWithHintCards: entry.solvedWithHintCards,
    revealedCards: entry.revealedCards,
    lastRevealedCards: entry.lastRevealedCards,
    revealedOnlyCards: entry.revealedOnlyCards,
  }));
}

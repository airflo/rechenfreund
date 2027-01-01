import { getModuleTitle } from '../modules/registry';
import { AttemptRecord, LeitnerCard } from '../storage/schema';

export interface PatternInsight {
  id: string;
  moduleId: string;
  label: string;
  attemptCount: number;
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
  const rangeTag = tags.find((t) => t.startsWith('range:'));
  const rangeNum = rangeTag ? Number(rangeTag.split(':')[1]) : null;
  const modTitle = getModuleTitle(attempt.moduleId);

  if (attempt.moduleId === 'addition' || attempt.moduleId === 'subtraction') {
    const carryYes = tags.includes('carry:yes');
    const carryNo = tags.includes('carry:no');
    if (rangeNum && (carryYes || carryNo)) {
      const carryLabel = carryYes ? 'mit Zehnerübergang' : 'ohne Zehnerübergang';
      results.push({
        id: `${attempt.moduleId}:r${rangeNum}:${carryYes ? 'with' : 'without'}`,
        label: `${modTitle} bis ${rangeNum.toLocaleString('de-DE')} (${carryLabel})`,
        suggestedConfig: {
          range: rangeNum,
          carryMode: carryYes ? 'with' : 'without',
        },
      });
    }
  } else if (attempt.moduleId === 'multiplication') {
    if (rangeNum === 10) {
      const rowTags = tags.filter((t) => t.startsWith('row:'));
      for (const rt of rowTags) {
        const row = Number(rt.split(':')[1]);
        if (row >= 2 && row <= 10) {
          results.push({
            id: `multiplication:row:${row}`,
            label: `Einmaleins: ${row}er-Reihe`,
            suggestedConfig: { range: 10, focusRow: row },
          });
        }
      }
    } else if (rangeNum) {
      const scope = tags.includes('scope:both-large') ? 'both-large' : 'one-up-to-10';
      const scopeText =
        scope === 'one-up-to-10' ? `1 Faktor bis 10, 1 bis ${rangeNum}` : `beide bis ${rangeNum}`;
      results.push({
        id: `multiplication:r${rangeNum}:${scope}`,
        label: `Malrechnen (${scopeText})`,
        suggestedConfig: { range: rangeNum, factorScope: scope, focusRow: null },
      });
    }
  } else if (attempt.moduleId === 'division') {
    const remEnabled = tags.includes('remainder:enabled');
    if (rangeNum) {
      const scope = tags.includes('scope:both-large') ? 'both-large' : 'one-up-to-10';
      const remLabel = remEnabled ? 'mit Rest' : 'ohne Rest';
      results.push({
        id: `division:r${rangeNum}:${scope}:${remEnabled ? 'rem' : 'exact'}`,
        label: `Geteilt bis ${rangeNum} (${remLabel})`,
        suggestedConfig: {
          range: rangeNum,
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
      (a) => a.firstTryCorrect && !a.usedHint && !a.revealedSolution,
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
  const byModule = new Map<string, [number, number, number, number, number]>();

  for (const card of cards) {
    let counts = byModule.get(card.moduleId);
    if (!counts) {
      counts = [0, 0, 0, 0, 0];
      byModule.set(card.moduleId, counts);
    }
    counts[card.box - 1] += 1;
  }

  return Array.from(byModule.entries()).map(([moduleId, boxes]) => ({
    moduleId,
    title: getModuleTitle(moduleId),
    boxes,
    totalCards: boxes.reduce((a, b) => a + b, 0),
  }));
}

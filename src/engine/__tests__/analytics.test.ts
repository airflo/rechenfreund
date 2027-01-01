import { describe, expect, it } from 'vitest';
import { AttemptRecord } from '../../storage/schema';
import { computePatternInsights } from '../analytics';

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
      // Needs practice: subtraction up to 100 with carry (1/4)
      makeAttempt({ id: '5', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, tries: 2 }),
      makeAttempt({ id: '6', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, tries: 3 }),
      makeAttempt({ id: '7', tags: ['range:100', 'carry:yes'], firstTryCorrect: true }),
      makeAttempt({ id: '8', tags: ['range:100', 'carry:yes'], firstTryCorrect: false, usedHint: true }),
    ];

    const res = computePatternInsights(attempts, 3);
    expect(res.strengths.map((s) => s.id)).toContain('subtraction:r10:without');
    expect(res.practiceNext.map((p) => p.id)).toContain('subtraction:r100:with');
    expect(res.practiceNext[0].suggestedConfig).toEqual({ range: 100, carryMode: 'with' });
  });
});

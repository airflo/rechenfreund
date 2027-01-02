import { describe, expect, it } from 'vitest';
import {
  describeFeedbackAdvanceMode,
  FEEDBACK_ADVANCE_OPTIONS,
  formatAnswerSlotAriaLabel,
  getDisplayedRoundTaskNumber,
  getFeedbackAdvanceDelayMs,
  getRoundDotState,
} from '../feedbackTiming';

describe('feedback advance timing helpers', () => {
  it('returns the expected delay or manual null for each preference mode', () => {
    expect(getFeedbackAdvanceDelayMs('standard', false)).toBe(1050);
    expect(getFeedbackAdvanceDelayMs(undefined, false)).toBe(1050);
    expect(getFeedbackAdvanceDelayMs('longer', false)).toBe(2600);
    expect(getFeedbackAdvanceDelayMs('manual', false)).toBeNull();
    // Revealed solutions already waited for an explicit "Weiter" click
    expect(getFeedbackAdvanceDelayMs('manual', true)).toBe(400);
    expect(getFeedbackAdvanceDelayMs('longer', true)).toBe(400);
  });

  it('provides human-readable German hints for every advance mode', () => {
    expect(FEEDBACK_ADVANCE_OPTIONS).toHaveLength(3);
    expect(describeFeedbackAdvanceMode('standard')).toContain('1 Sekunde');
    expect(describeFeedbackAdvanceMode('longer')).toContain('2,5 Sekunden');
    expect(describeFeedbackAdvanceMode('manual')).toContain('Weiter');
    expect(describeFeedbackAdvanceMode(undefined)).toBe(FEEDBACK_ADVANCE_OPTIONS[0].hint);
  });

  it('formats spoken task-aware aria-labels for all four operators', () => {
    expect(
      formatAnswerSlotAriaLabel({ operandA: 4, operandB: 3, operator: '+' }, ''),
    ).toBe('Dein Ergebnis für 4 plus 3: noch leer');
    expect(
      formatAnswerSlotAriaLabel({ operandA: 9, operandB: 5, operator: '−' }, '4'),
    ).toBe('Dein Ergebnis für 9 minus 5: 4');
    expect(
      formatAnswerSlotAriaLabel({ operandA: 6, operandB: 7, operator: '×' }, '42'),
    ).toBe('Dein Ergebnis für 6 mal 7: 42');
    expect(
      formatAnswerSlotAriaLabel({ operandA: 15, operandB: 3, operator: '÷' }, ''),
    ).toBe('Dein Ergebnis für 15 geteilt durch 3: noch leer');
  });

  it('keeps the displayed round task number on the just-completed task while feedback is visible', () => {
    // Active task 1 before answering
    expect(getDisplayedRoundTaskNumber(0, 10, false)).toBe(1);
    // Task 1 answered, feedback still visible (manual or auto-delay): must stay on 1
    expect(getDisplayedRoundTaskNumber(1, 10, true)).toBe(1);
    // After advancing to task 2: now shows 2
    expect(getDisplayedRoundTaskNumber(1, 10, false)).toBe(2);
    // Task 10 (last task) answered, feedback still visible: stays on 10
    expect(getDisplayedRoundTaskNumber(10, 10, true)).toBe(10);
  });

  it('keeps round progress dots consistent with the header during feedback and after advancing', () => {
    // On task 1 before answering: dot 0 is current, dot 1 is upcoming
    expect(getRoundDotState(0, 0, [], false)).toBe('current');
    expect(getRoundDotState(1, 0, [], false)).toBe('upcoming');

    // During feedback for task 1: dot 0 is done, dot 1 is NOT yet current
    expect(getRoundDotState(0, 1, ['solved'], true)).toBe('done');
    expect(getRoundDotState(1, 1, ['solved'], true)).toBe('upcoming');

    // After advancing to task 2: dot 0 is done, dot 1 becomes current
    expect(getRoundDotState(0, 1, ['solved'], false)).toBe('done');
    expect(getRoundDotState(1, 1, ['solved'], false)).toBe('current');

    // Revealed task shows revealed dot and does not advance current dot early
    expect(getRoundDotState(0, 1, ['revealed-solution'], true)).toBe('revealed');
    expect(getRoundDotState(1, 1, ['revealed-solution'], true)).toBe('upcoming');
  });
});

import { describe, expect, it } from 'vitest';
import {
  describeFeedbackAdvanceMode,
  FEEDBACK_ADVANCE_OPTIONS,
  formatAnswerSlotAriaLabel,
  getFeedbackAdvanceDelayMs,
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
});

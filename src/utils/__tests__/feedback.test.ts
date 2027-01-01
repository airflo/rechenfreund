import { describe, expect, it } from 'vitest';
import {
  FeedbackTask,
  getCloseAnswerTolerance,
  getWrongAnswerFeedback,
  isCloseAnswer,
} from '../feedback';
import { pickMessage } from '../messages';

const PROXIMITY_PATTERN = /nah dran|fast|knapp/i;

describe('wrong-answer closeness feedback', () => {
  it('computes sensible absolute and relative closeness tolerances across number ranges', () => {
    expect(getCloseAnswerTolerance(2)).toBe(1);
    expect(getCloseAnswerTolerance(9)).toBe(2);
    expect(getCloseAnswerTolerance(15)).toBe(2);
    expect(getCloseAnswerTolerance(40)).toBe(2);
    expect(getCloseAnswerTolerance(100)).toBe(5);
    expect(getCloseAnswerTolerance(820)).toBe(41);
  });

  it('never claims proximity for far answers in addition (issue #3 repro: 2 + 7 with 99999)', () => {
    const task: FeedbackTask = {
      operandA: 2,
      operandB: 7,
      operator: '+',
      expectedAnswer: 9,
      needsRemainderInput: false,
    };

    // Close within ±2
    for (const closeVal of [7, 8, 10, 11]) {
      expect(isCloseAnswer(task, closeVal)).toBe(true);
      const fb = getWrongAnswerFeedback(task, closeVal, 0, closeVal);
      expect(fb.isClose).toBe(true);
      expect(fb.focusRemainder).toBe(false);
      expect(fb.message).toMatch(PROXIMITY_PATTERN);
    }

    // Far answers (including 99999) must ALWAYS produce neutral encouragement for every rotation index
    for (const farVal of [0, 6, 12, 50, 99999]) {
      expect(isCloseAnswer(task, farVal)).toBe(false);
      for (let idx = 0; idx < 10; idx++) {
        const fb = getWrongAnswerFeedback(task, farVal, 0, idx);
        expect(fb.isClose).toBe(false);
        expect(fb.focusRemainder).toBe(false);
        expect(fb.message).not.toMatch(PROXIMITY_PATTERN);
      }
    }
  });

  it('handles very small results, large addition/subtraction, multiplication, and exact division', () => {
    const tinyAdd: FeedbackTask = {
      operandA: 1,
      operandB: 1,
      operator: '+',
      expectedAnswer: 2,
      needsRemainderInput: false,
    };
    expect(isCloseAnswer(tinyAdd, 1)).toBe(true);
    expect(isCloseAnswer(tinyAdd, 3)).toBe(true);
    expect(isCloseAnswer(tinyAdd, 4)).toBe(false);

    const largeSub: FeedbackTask = {
      operandA: 520,
      operandB: 180,
      operator: '−',
      expectedAnswer: 340, // 5% => ±17
      needsRemainderInput: false,
    };
    expect(isCloseAnswer(largeSub, 330)).toBe(true);
    expect(isCloseAnswer(largeSub, 357)).toBe(true);
    expect(isCloseAnswer(largeSub, 300)).toBe(false);
    expect(isCloseAnswer(largeSub, 99999)).toBe(false);

    const mul: FeedbackTask = {
      operandA: 7,
      operandB: 8,
      operator: '×',
      expectedAnswer: 56, // 5% => ±3
      needsRemainderInput: false,
    };
    expect(isCloseAnswer(mul, 54)).toBe(true);
    expect(isCloseAnswer(mul, 59)).toBe(true);
    expect(isCloseAnswer(mul, 48)).toBe(false);
    expect(isCloseAnswer(mul, 560)).toBe(false);

    const exactDiv: FeedbackTask = {
      operandA: 48,
      operandB: 6,
      operator: '÷',
      expectedAnswer: 8, // ±2
      expectedRemainder: 0,
      needsRemainderInput: false,
    };
    expect(isCloseAnswer(exactDiv, 7)).toBe(true);
    expect(isCloseAnswer(exactDiv, 10)).toBe(true);
    expect(isCloseAnswer(exactDiv, 4)).toBe(false);
    expect(isCloseAnswer(exactDiv, 80)).toBe(false);
  });

  it('handles division with remainder accurately for right quotient, close answers, equivalent decompositions, and wildly off remainders', () => {
    const divRem: FeedbackTask = {
      operandA: 17,
      operandB: 5,
      operator: '÷',
      expectedAnswer: 3, // tolerance ±1
      expectedRemainder: 2,
      needsRemainderInput: true,
    };

    // Correct quotient, wrong remainder < divisor -> focuses remainder without false claim
    const remWrong = getWrongAnswerFeedback(divRem, 3, 1, 0);
    expect(remWrong.focusRemainder).toBe(true);
    expect(remWrong.message).toBe(
      'Das Ergebnis stimmt schon! Schau dir nur noch einmal den Rest in Ruhe an.',
    );

    // Correct quotient, remainder >= divisor -> explains remainder must be smaller than divisor
    const remTooLarge = getWrongAnswerFeedback(divRem, 3, 7, 0);
    expect(remTooLarge.focusRemainder).toBe(true);
    expect(remTooLarge.isClose).toBe(false);
    expect(remTooLarge.message).toBe(
      'Das Ergebnis stimmt schon! Der Rest muss kleiner als 5 sein.',
    );

    // Close quotient + reasonable remainder -> close encouragement
    expect(isCloseAnswer(divRem, 2, 2)).toBe(true);
    expect(isCloseAnswer(divRem, 4, 0)).toBe(true);
    // Equivalent decomposition (2 × 5 + 7 = 17) -> close encouragement
    expect(isCloseAnswer(divRem, 2, 7)).toBe(true);
    expect(getWrongAnswerFeedback(divRem, 2, 7, 1).message).toMatch(PROXIMITY_PATTERN);

    // Close quotient BUT wildly off remainder -> MUST NOT claim closeness
    expect(isCloseAnswer(divRem, 2, 999)).toBe(false);
    expect(getWrongAnswerFeedback(divRem, 2, 999, 0).message).not.toMatch(PROXIMITY_PATTERN);

    // Far quotient even with matching remainder -> MUST NOT claim closeness
    expect(isCloseAnswer(divRem, 99, 2)).toBe(false);
    expect(isCloseAnswer(divRem, 99999, 0)).toBe(false);
    expect(getWrongAnswerFeedback(divRem, 99, 2, 1).message).not.toMatch(PROXIMITY_PATTERN);
  });

  it('keeps neutral encourage pool strictly free of closeness claims', () => {
    for (let i = 0; i < 12; i++) {
      expect(pickMessage('encourage', i)).not.toMatch(PROXIMITY_PATTERN);
      expect(pickMessage('encourage-close', i)).toMatch(PROXIMITY_PATTERN);
    }
  });
});

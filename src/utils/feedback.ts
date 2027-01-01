import { PracticeTask } from '../modules/types';
import { pickMessage } from './messages';

export type FeedbackTask = Pick<
  PracticeTask,
  'operandA' | 'operandB' | 'operator' | 'expectedAnswer' | 'expectedRemainder' | 'needsRemainderInput'
>;

export interface WrongAnswerFeedback {
  message: string;
  isClose: boolean;
  focusRemainder: boolean;
}

/**
 * Maximum deviation considered "nah dran" for an expected numeric result:
 * - ±1 for very small results (<= 3) so triple the answer isn't called "close"
 * - ±2 for small/elementary results (4..40)
 * - ±5% (rounded) for larger number ranges (e.g. ±5 at 100, ±25 at 500)
 */
export function getCloseAnswerTolerance(expectedAnswer: number): number {
  const absExpected = Math.abs(expectedAnswer);
  if (absExpected <= 3) return 1;
  return Math.max(2, Math.round(absExpected * 0.05));
}

/**
 * Evaluates whether an incorrect answer is genuinely close to the expected result.
 * Works across addition, subtraction, multiplication, exact division, and division with remainder.
 */
export function isCloseAnswer(
  task: FeedbackTask,
  givenAnswer: number,
  givenRemainder = 0,
): boolean {
  if (!Number.isFinite(givenAnswer) || !Number.isFinite(givenRemainder)) {
    return false;
  }

  const answerDiff = Math.abs(givenAnswer - task.expectedAnswer);
  const answerTolerance = getCloseAnswerTolerance(task.expectedAnswer);

  if (!task.needsRemainderInput) {
    return answerDiff > 0 && answerDiff <= answerTolerance;
  }

  const expectedRemainder = task.expectedRemainder ?? 0;
  const remainderDiff = Math.abs(givenRemainder - expectedRemainder);

  // Exact quotient with wrong remainder is handled specifically before this check,
  // but still considered close only if the remainder itself is valid and nearby.
  if (answerDiff === 0) {
    return (
      remainderDiff > 0 &&
      givenRemainder >= 0 &&
      givenRemainder < task.operandB &&
      remainderDiff <= 2
    );
  }

  if (answerDiff > answerTolerance || givenRemainder < 0) {
    return false;
  }

  // Quotient is close; ensure the remainder is also reasonable rather than wildly off (e.g. "2 Rest 999")
  if (remainderDiff <= 2 && givenRemainder < task.operandB) {
    return true;
  }

  // Also treat an equivalent/near-equivalent decomposition as close
  // (e.g. 17 ÷ 5 = 2 Rest 7 where 2×5 + 7 = 17, only 1 group away from 3 Rest 2)
  const divisor = task.operandB;
  const reconstructedDividend = givenAnswer * divisor + givenRemainder;
  const dividendDiff = Math.abs(reconstructedDividend - task.operandA);
  const dividendTolerance = getCloseAnswerTolerance(task.operandA);

  return givenRemainder < divisor * 2 && dividendDiff <= dividendTolerance;
}

/**
 * Selects factually accurate, calm encouragement after an incorrect answer.
 * Claims proximity ("nah dran" / "Fast!") ONLY when the answer is actually close.
 */
export function getWrongAnswerFeedback(
  task: FeedbackTask,
  givenAnswer: number,
  givenRemainder: number,
  messageIndex: number,
): WrongAnswerFeedback {
  if (task.needsRemainderInput && givenAnswer === task.expectedAnswer) {
    const message =
      givenRemainder >= task.operandB
        ? `Das Ergebnis stimmt schon! Der Rest muss kleiner als ${task.operandB} sein.`
        : 'Das Ergebnis stimmt schon! Schau dir nur noch einmal den Rest in Ruhe an.';
    return {
      message,
      isClose: isCloseAnswer(task, givenAnswer, givenRemainder),
      focusRemainder: true,
    };
  }

  const close = isCloseAnswer(task, givenAnswer, givenRemainder);
  return {
    message: pickMessage(close ? 'encourage-close' : 'encourage', messageIndex),
    isClose: close,
    focusRemainder: false,
  };
}

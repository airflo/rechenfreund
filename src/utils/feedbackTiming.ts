import { PracticeTask } from '../modules/types';
import { AttemptOutcomeKind, FeedbackAdvanceMode } from '../storage/schema';

export type RoundDotState = 'done' | 'revealed' | 'current' | 'upcoming';

export interface FeedbackAdvanceOption {
  value: FeedbackAdvanceMode;
  label: string;
  hint: string;
}

export const FEEDBACK_ADVANCE_OPTIONS: FeedbackAdvanceOption[] = [
  {
    value: 'standard',
    label: 'Normal (~1 Sek.)',
    hint: 'Nach einer richtigen Antwort geht es nach etwa 1 Sekunde automatisch weiter.',
  },
  {
    value: 'longer',
    label: 'Länger zeigen (~2,5 Sek.)',
    hint: 'Die Rückmeldung bleibt länger stehen (~2,5 Sekunden), damit du sie in Ruhe lesen kannst.',
  },
  {
    value: 'manual',
    label: 'Mit „Weiter“-Knopf',
    hint: 'Kein automatisches Weiterblättern – erst wenn du auf „Weiter“ tippst, kommt die nächste Aufgabe.',
  },
];

/**
 * Returns the auto-advance delay in milliseconds, or null when the learner
 * advances manually via the "Weiter" button.
 */
export function getFeedbackAdvanceDelayMs(
  mode: FeedbackAdvanceMode | undefined,
  revealedSolution: boolean,
): number | null {
  if (revealedSolution) return 400;
  if (mode === 'manual') return null;
  if (mode === 'longer') return 2600;
  return 1050;
}

export function describeFeedbackAdvanceMode(mode: FeedbackAdvanceMode | undefined): string {
  return (
    FEEDBACK_ADVANCE_OPTIONS.find((opt) => opt.value === mode)?.hint ??
    FEEDBACK_ADVANCE_OPTIONS[0].hint
  );
}

/**
 * Returns the 1-based task number for the round header.
 * While feedback for the just-completed task is still visible (`isAdvancing`),
 * keep showing that task's number until the view actually transitions to the next task.
 */
export function getDisplayedRoundTaskNumber(
  completedCount: number,
  roundSize: number,
  isAdvancing: boolean,
): number {
  const safeRoundSize = Math.max(1, roundSize);
  const activeIndex = isAdvancing ? Math.max(0, completedCount - 1) : Math.max(0, completedCount);
  return Math.min(activeIndex + 1, safeRoundSize);
}

/**
 * Returns the visual state of a round progress dot so dots stay consistent with the
 * displayed task number during manual and timed feedback windows.
 */
export function getRoundDotState(
  index: number,
  completedCount: number,
  roundOutcomes: readonly AttemptOutcomeKind[],
  isAdvancing: boolean,
): RoundDotState {
  if (index < completedCount) {
    return roundOutcomes[index] === 'revealed-solution' ? 'revealed' : 'done';
  }
  if (!isAdvancing && index === completedCount) {
    return 'current';
  }
  return 'upcoming';
}

const SPOKEN_OPERATORS: Record<PracticeTask['operator'], string> = {
  '+': 'plus',
  '−': 'minus',
  '×': 'mal',
  '÷': 'geteilt durch',
};

/**
 * Builds a clear, task-aware accessible name for the answer slot so screen
 * readers announce the new equation immediately when focus moves on advance.
 */
export function formatAnswerSlotAriaLabel(
  task: Pick<PracticeTask, 'operandA' | 'operandB' | 'operator'>,
  answerInput: string,
): string {
  const op = SPOKEN_OPERATORS[task.operator] ?? task.operator;
  const valueText = answerInput !== '' ? answerInput : 'noch leer';
  return `Dein Ergebnis für ${task.operandA} ${op} ${task.operandB}: ${valueText}`;
}

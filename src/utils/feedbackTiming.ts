import { PracticeTask } from '../modules/types';
import { FeedbackAdvanceMode } from '../storage/schema';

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

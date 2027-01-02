import { formatOutcomeBreakdown } from './outcomeLabels';

export interface TopicCardProgress {
  solvedWithoutHintCards: number;
  solvedWithHintCards: number;
  revealedCards: number;
  hasActivePractice: boolean;
}

/**
 * Produces the status badge label on HomeView practice topic cards using the same
 * three categories as Lernblick ("selbst gelöst", "mit Tipp gelöst", "Lösung angesehen").
 * Unstarted topics show "Starten" (never "Neu starten"); paused topics with
 * no completed cards yet show "Weiter".
 */
export function describeTopicCardBadge({
  solvedWithoutHintCards,
  solvedWithHintCards,
  revealedCards,
  hasActivePractice,
}: TopicCardProgress): string {
  const totalCards = solvedWithoutHintCards + solvedWithHintCards + revealedCards;
  if (totalCards === 0) {
    return hasActivePractice ? 'Weiter' : 'Starten';
  }
  return formatOutcomeBreakdown({
    solvedWithoutHint: solvedWithoutHintCards,
    solvedWithHint: solvedWithHintCards,
    revealedSolution: revealedCards,
  });
}

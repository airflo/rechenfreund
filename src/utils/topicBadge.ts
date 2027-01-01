export interface TopicCardProgress {
  totalCards: number;
  masteredCards: number;
  revealedOnlyCards: number;
  hasActivePractice: boolean;
}

/**
 * Produces the status badge label on HomeView practice topic cards.
 * Unstarted topics show "Starten" (never "Neu starten"); paused topics with
 * no completed cards yet show "Weiter"; topics with progress show their status.
 */
export function describeTopicCardBadge({
  totalCards,
  masteredCards,
  revealedOnlyCards,
  hasActivePractice,
}: TopicCardProgress): string {
  const solvedCards = Math.max(0, totalCards - revealedOnlyCards);
  if (totalCards === 0) {
    return hasActivePractice ? 'Weiter' : 'Starten';
  }
  if (masteredCards > 0) {
    return `${masteredCards} schon sicher`;
  }
  if (solvedCards > 0) {
    return revealedOnlyCards > 0
      ? `${solvedCards} geübt · ${revealedOnlyCards} zum Wiederholen`
      : `${solvedCards} im Zettelkasten`;
  }
  return `${revealedOnlyCards} zum Wiederholen`;
}

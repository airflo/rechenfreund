import { formatCount } from './pluralize';

export interface OutcomeCounts {
  solvedWithoutHint: number;
  solvedWithHint: number;
  revealedSolution: number;
}

/**
 * Formats the three disjoint task outcome categories using uniform German labels
 * across topic cards, Lernblick overview, Zettelkasten summaries, training sessions,
 * and dialogs:
 * - "selbst gelöst"
 * - "mit Tipp gelöst"
 * - "Lösung angesehen" / "Lösungen angesehen"
 */
export function formatOutcomeBreakdown(
  counts: OutcomeCounts,
  emptyLabel = '0 Aufgaben',
): string {
  const parts: string[] = [];
  if (counts.solvedWithoutHint > 0) {
    parts.push(`${counts.solvedWithoutHint} selbst gelöst`);
  }
  if (counts.solvedWithHint > 0) {
    parts.push(`${counts.solvedWithHint} mit Tipp gelöst`);
  }
  if (counts.revealedSolution > 0) {
    parts.push(`${formatCount(counts.revealedSolution, 'Lösung', 'Lösungen')} angesehen`);
  }
  return parts.length > 0 ? parts.join(' · ') : emptyLabel;
}

/**
 * Formats the per-module Zettelkasten header line in Lernblick using
 * "bekannte Aufgabe(n)" instead of the internal Leitner term "Karte(n)".
 */
export function formatZettelkastenSummary(counts: OutcomeCounts): string {
  const total = counts.solvedWithoutHint + counts.solvedWithHint + counts.revealedSolution;
  return `${formatCount(total, 'bekannte Aufgabe', 'bekannte Aufgaben')} (${formatOutcomeBreakdown(counts)})`;
}

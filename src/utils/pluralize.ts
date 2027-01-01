/**
 * German singular/plural helper.
 * Returns `singular` for count === 1 and `plural` for 0, 2, 3, ...
 */
export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

/**
 * Formats a count together with its matching German singular/plural noun or phrase.
 * Examples:
 * - formatCount(0, 'Aufgabe', 'Aufgaben') -> "0 Aufgaben"
 * - formatCount(1, 'Aufgabe', 'Aufgaben') -> "1 Aufgabe"
 * - formatCount(3, 'Aufgabe', 'Aufgaben') -> "3 Aufgaben"
 */
export function formatCount(count: number, singular: string, plural: string): string {
  return `${count} ${pluralize(count, singular, plural)}`;
}

/**
 * Formats the Zettelkasten due-cards hint in PracticeView with correct verb agreement:
 * - 1 -> "Im Zettelkasten wartet 1 bekannte Aufgabe zur sanften Wiederholung."
 * - 3 -> "Im Zettelkasten warten 3 bekannte Aufgaben zur sanften Wiederholung."
 */
export function formatDueCardsHint(dueCount: number): string {
  return `Im Zettelkasten ${pluralize(dueCount, 'wartet', 'warten')} ${formatCount(
    dueCount,
    'bekannte Aufgabe',
    'bekannte Aufgaben',
  )} zur sanften Wiederholung.`;
}

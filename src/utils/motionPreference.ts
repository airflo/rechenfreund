import { AppPreferences, MotionPreference } from '../storage/schema';

export interface MotionPreferenceOption {
  value: MotionPreference;
  label: string;
}

export const MOTION_PREFERENCE_OPTIONS: MotionPreferenceOption[] = [
  { value: 'system', label: 'Wie System' },
  { value: 'full', label: 'Animationen an' },
  { value: 'reduced', label: 'Bewegung reduzieren' },
];

/**
 * Resolves the stored preference mode with backwards compatibility for
 * pre-v1.4.0 records that only stored the boolean `reducedMotion`.
 */
export function getNormalizedMotionPreference(
  prefs: Pick<AppPreferences, 'motionPreference' | 'reducedMotion'>,
): MotionPreference {
  if (
    prefs.motionPreference === 'system' ||
    prefs.motionPreference === 'reduced' ||
    prefs.motionPreference === 'full'
  ) {
    return prefs.motionPreference;
  }
  return prefs.reducedMotion ? 'reduced' : 'system';
}

/**
 * Computes whether animations should currently be reduced/disabled.
 * - 'system': follows OS `prefers-reduced-motion: reduce`
 * - 'reduced': always reduced (overrides OS no-preference)
 * - 'full': always enabled (overrides OS prefers-reduced-motion: reduce)
 */
export function resolveReducedMotion(
  prefs: Pick<AppPreferences, 'motionPreference' | 'reducedMotion'>,
  systemPrefersReducedMotion: boolean,
): boolean {
  const mode = getNormalizedMotionPreference(prefs);
  if (mode === 'reduced') return true;
  if (mode === 'full') return false;
  return systemPrefersReducedMotion;
}

export function describeMotionPreference(
  mode: MotionPreference,
  systemPrefersReducedMotion: boolean,
): string {
  if (mode === 'system') {
    return systemPrefersReducedMotion
      ? 'Folgt deiner Systemeinstellung (aktuell: Bewegung reduziert).'
      : 'Folgt deiner Systemeinstellung (aktuell: Animationen an).';
  }
  if (mode === 'full') {
    return 'Feuerwerk und Begleiter-Animationen sind immer an (überschreibt die Systemeinstellung).';
  }
  return 'Feuerwerk und Bewegungen sind immer ausgeschaltet – alle Rückmeldungen bleiben klar lesbar.';
}

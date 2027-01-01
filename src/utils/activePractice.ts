import { getPracticeModule } from '../modules/registry';
import { ActivePracticeState } from '../storage/schema';

export interface ActivePracticeSummary {
  moduleId: string;
  moduleTitle: string;
  moduleSymbol: string;
  accentColor: string;
  accentSoft: string;
  isRound: boolean;
  solvedCount: number;
  currentStep: number;
  totalSteps: number | null;
  badgeLabel: string;
  headline: string;
  detail: string;
}

/**
 * Validates that a persisted practice snapshot belongs to an existing module
 * and still has remaining tasks (never offers already completed rounds).
 */
export function isResumablePracticeState(
  state: ActivePracticeState | null | undefined,
): state is ActivePracticeState {
  if (!state || state.version !== 1) return false;
  const module = getPracticeModule(state.moduleId);
  if (!module) return false;
  if (!state.currentTask || !state.session) return false;

  const normalized = module.normalizeConfig(state.config);
  if (normalized.mode === 'round' && state.solvedCount >= normalized.roundSize) {
    return false;
  }

  return true;
}

/**
 * Produces child-friendly resume labels such as "Weiter geht’s bei Aufgabe 3 von 10".
 */
export function describeActivePracticeProgress(
  state: ActivePracticeState,
): ActivePracticeSummary | null {
  if (!isResumablePracticeState(state)) return null;
  const module = getPracticeModule(state.moduleId);
  if (!module) return null;

  const normalized = module.normalizeConfig(state.config);
  const configLabel = state.session.configLabel || module.describeConfig(normalized);
  const isRound = normalized.mode === 'round';
  const totalSteps = isRound ? normalized.roundSize : null;
  const currentStep = isRound
    ? Math.min(state.solvedCount + 1, normalized.roundSize)
    : state.solvedCount + 1;

  const badgeLabel = state.paused
    ? isRound
      ? 'Pausierte Runde'
      : 'Pausierte Übung'
    : isRound
      ? 'Laufende Runde'
      : 'Laufende Übung';

  const headline = isRound
    ? `Weiter geht’s bei Aufgabe ${currentStep} von ${normalized.roundSize}`
    : state.solvedCount > 0
      ? `Weiter geht’s nach ${state.solvedCount} ${state.solvedCount === 1 ? 'Aufgabe' : 'Aufgaben'}`
      : 'Weiter geht’s beim freien Üben';

  return {
    moduleId: module.id,
    moduleTitle: module.title,
    moduleSymbol: module.symbol,
    accentColor: module.accentColor,
    accentSoft: module.accentSoft,
    isRound,
    solvedCount: state.solvedCount,
    currentStep,
    totalSteps,
    badgeLabel,
    headline,
    detail: `${module.title} · ${configLabel}`,
  };
}

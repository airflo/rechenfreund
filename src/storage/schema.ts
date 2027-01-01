import { PracticeTask } from '../modules/types';

export type CompanionId = 'fox' | 'owl' | 'hedgehog' | 'panda' | 'otter';

export type FeedbackAdvanceMode = 'standard' | 'longer' | 'manual';

export type MotionPreference = 'system' | 'reduced' | 'full';

export interface AppPreferences {
  soundEnabled: boolean;
  /** Legacy boolean kept in sync for backwards compatibility; prefer motionPreference */
  reducedMotion: boolean;
  motionPreference?: MotionPreference;
  companion: CompanionId;
  onboardingCompleted: boolean;
  feedbackAdvanceMode: FeedbackAdvanceMode;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  soundEnabled: true,
  reducedMotion: false,
  motionPreference: 'system',
  companion: 'fox',
  onboardingCompleted: false,
  feedbackAdvanceMode: 'standard',
};

export interface ModuleSettingRecord {
  moduleId: string;
  config: Record<string, unknown>;
  updatedAt: number;
}

export type AttemptOutcomeKind = 'solved' | 'solved-with-hint' | 'revealed-solution';

export function classifyAttemptOutcome(input: {
  outcome?: AttemptOutcomeKind;
  usedHint: boolean;
  revealedSolution: boolean;
}): AttemptOutcomeKind {
  if (input.outcome) return input.outcome;
  if (input.revealedSolution) return 'revealed-solution';
  if (input.usedHint) return 'solved-with-hint';
  return 'solved';
}

export interface LeitnerCard {
  taskKey: string;
  moduleId: string;
  box: 1 | 2 | 3 | 4 | 5;
  nextDueAt: number;
  seenCount: number;
  firstTryCount: number;
  /** Number of times solved independently (with or without hint; excludes revealed solutions) */
  solvedCount?: number;
  /** Number of times solved with a hint (without revealing the solution) */
  hintSolvedCount?: number;
  /** Number of times the learner viewed the solution instead of solving independently */
  revealedCount?: number;
  /** Outcome of the most recent encounter with this task */
  lastOutcome?: AttemptOutcomeKind;
  lastResponseMs: number;
  avgResponseMs: number;
  lastSeenAt: number;
  tags: string[];
  /** Optional serialized task payload so due cards can be replayed deterministically */
  taskPayload?: {
    operandA: number;
    operandB: number;
    operator: '+' | '−' | '×' | '÷';
    expectedAnswer: number;
    expectedRemainder?: number;
    needsRemainderInput: boolean;
    difficultyBaseMs: number;
  };
}

export interface TrainingSession {
  id: string;
  moduleId: string;
  startedAt: number;
  endedAt: number;
  mode: 'round' | 'free';
  configLabel: string;
  configSnapshot: Record<string, unknown>;
  /** Independently solved tasks (self-solved + with hint; excludes revealed solutions) */
  solvedCount: number;
  firstTryCount: number;
  /** Total tasks worked through in this session, including revealed solutions */
  completedCount?: number;
  /** Tasks solved without hint and without revealing the solution */
  solvedWithoutHintCount?: number;
  /** Tasks solved after using a hint (without revealing the solution) */
  hintSolvedCount?: number;
  /** Tasks where the solution was revealed instead of solved independently */
  revealedCount?: number;
}

export interface AttemptRecord {
  id: string;
  sessionId: string;
  moduleId: string;
  taskKey: string;
  prompt: string;
  firstTryCorrect: boolean;
  tries: number;
  usedHint: boolean;
  revealedSolution: boolean;
  /** Explicit classification; derived from usedHint/revealedSolution for legacy records */
  outcome?: AttemptOutcomeKind;
  responseMs: number;
  tags: string[];
  timestamp: number;
}

export interface LearningUnitProgress {
  unitKey: string;
  moduleId: string;
  completed: boolean;
  completedAt: number | null;
  viewCount: number;
  lastViewedAt: number;
}

export interface ActivePracticeState {
  version: 1;
  moduleId: string;
  config: Record<string, unknown>;
  session: TrainingSession;
  currentTask: PracticeTask;
  isReviewCard: boolean;
  reviewReason?: 'due' | 'revealed' | null;
  /** Independently solved tasks (excludes revealed solutions) */
  solvedCount: number;
  /** Total tasks completed in the round/session (defaults to solvedCount for legacy snapshots) */
  completedCount?: number;
  solvedWithoutHintCount?: number;
  hintSolvedCount?: number;
  revealedCount?: number;
  roundOutcomes?: AttemptOutcomeKind[];
  firstTryCount: number;
  recentKeys: string[];
  tries: number;
  showHint: boolean;
  revealedSolution: boolean;
  answerInput: string;
  remainderInput: string;
  taskElapsedMs: number;
  updatedAt: number;
  /** True when the learner explicitly paused; false while running (kept for reload recovery) */
  paused: boolean;
}

export const DB_NAME = 'rechenfreund-db';
export const DB_VERSION = 1;

export const STORES = {
  META: 'meta',
  MODULE_SETTINGS: 'moduleSettings',
  CARDS: 'cards',
  SESSIONS: 'sessions',
  ATTEMPTS: 'attempts',
  LEARNING_PROGRESS: 'learningProgress',
} as const;

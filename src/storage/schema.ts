import { PracticeTask } from '../modules/types';

export type CompanionId = 'fox' | 'owl' | 'hedgehog' | 'panda' | 'otter';

export interface AppPreferences {
  soundEnabled: boolean;
  reducedMotion: boolean;
  companion: CompanionId;
  onboardingCompleted: boolean;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  soundEnabled: true,
  reducedMotion: false,
  companion: 'fox',
  onboardingCompleted: false,
};

export interface ModuleSettingRecord {
  moduleId: string;
  config: Record<string, unknown>;
  updatedAt: number;
}

export interface LeitnerCard {
  taskKey: string;
  moduleId: string;
  box: 1 | 2 | 3 | 4 | 5;
  nextDueAt: number;
  seenCount: number;
  firstTryCount: number;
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
  solvedCount: number;
  firstTryCount: number;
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
  solvedCount: number;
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

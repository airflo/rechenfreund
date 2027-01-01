export type PracticeMode = 'round' | 'free';
export type CarryMode = 'mixed' | 'without' | 'with';
export type AddSubRange = 10 | 20 | 100 | 1000;
export type MulDivRange = 100 | 1000 | 10000;
export type FactorScope = 'one-up-to-10' | 'both-large';
export type RemainderMode = 'exact' | 'with-remainder';

export interface BasePracticeConfig {
  mode: PracticeMode;
  roundSize: 8 | 10 | 12;
}

export interface AddSubConfig extends BasePracticeConfig {
  range: AddSubRange;
  carryMode: CarryMode;
}

export interface MultiplicationConfig extends BasePracticeConfig {
  range: MulDivRange;
  rangeModel?: 'zahlenraum';
  factorScope: FactorScope;
  /** Optional focus on a single multiplication table row (1..10) when range === 100 (Kleines 1×1) */
  focusRow: number | null;
}

export interface DivisionConfig extends BasePracticeConfig {
  range: MulDivRange;
  rangeModel?: 'zahlenraum';
  factorScope: FactorScope;
  remainderMode: RemainderMode;
}

export type AnyPracticeConfig = AddSubConfig | MultiplicationConfig | DivisionConfig;

export interface PracticeTask {
  taskKey: string;
  moduleId: string;
  operandA: number;
  operandB: number;
  operator: '+' | '−' | '×' | '÷';
  expectedAnswer: number;
  expectedRemainder?: number;
  needsRemainderInput: boolean;
  tags: string[];
  hintText: string;
  difficultyBaseMs: number;
}

export interface PracticeModuleDefinition<TConfig extends BasePracticeConfig = BasePracticeConfig> {
  id: string;
  kind: 'practice';
  title: string;
  shortTitle: string;
  subtitle: string;
  symbol: string;
  accentColor: string;
  accentSoft: string;
  defaultConfig: TConfig;
  normalizeConfig: (raw: Record<string, unknown> | null | undefined) => TConfig;
  describeConfig: (config: TConfig) => string;
  generateTask: (config: TConfig, rng?: () => number) => PracticeTask;
  matchesConfig: (taskTags: string[], config: TConfig) => boolean;
  buildHint: (task: Pick<PracticeTask, 'operandA' | 'operandB' | 'operator' | 'expectedAnswer' | 'expectedRemainder'>) => string;
}

export interface LearnModuleDefinition {
  id: string;
  kind: 'learn';
  title: string;
  shortTitle: string;
  subtitle: string;
  symbol: string;
  accentColor: string;
  accentSoft: string;
  totalUnits: number;
}

export type MathModuleDefinition = PracticeModuleDefinition<any> | LearnModuleDefinition;

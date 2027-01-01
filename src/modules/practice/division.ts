import {
  DivisionConfig,
  FactorScope,
  MulDivRange,
  PracticeModuleDefinition,
  PracticeTask,
  RemainderMode,
} from '../types';

const VALID_RANGES: MulDivRange[] = [10, 20, 100];
const VALID_SCOPES: FactorScope[] = ['one-up-to-10', 'both-large'];
const VALID_REMAINDER: RemainderMode[] = ['exact', 'with-remainder'];

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function buildDivisionHint(
  task: Pick<PracticeTask, 'operandA' | 'operandB' | 'expectedAnswer' | 'expectedRemainder'>,
): string {
  const { operandA: dividend, operandB: divisor, expectedAnswer: q, expectedRemainder: rem = 0 } = task;
  if (rem > 0) {
    return `Tipp: Überlege, wie oft die ${divisor} in die ${dividend} passt. ${q} × ${divisor} = ${q * divisor} – wie viel bleibt noch bis ${dividend} übrig?`;
  }
  return `Tipp: Nutze die Umkehraufgabe: Welche Zahl mal ${divisor} ergibt ${dividend}?`;
}

export const divisionModule: PracticeModuleDefinition<DivisionConfig> = {
  id: 'division',
  kind: 'practice',
  title: 'Geteiltrechnen',
  shortTitle: 'Geteilt',
  subtitle: 'Aufteilen – glatt oder auch mit Rest',
  symbol: '÷',
  accentColor: '#7D6BB3',
  accentSoft: '#EFEBF8',
  defaultConfig: {
    range: 10,
    factorScope: 'one-up-to-10',
    remainderMode: 'exact',
    mode: 'round',
    roundSize: 8,
  },
  normalizeConfig(raw) {
    const range = VALID_RANGES.includes(raw?.range as MulDivRange)
      ? (raw?.range as MulDivRange)
      : this.defaultConfig.range;
    const factorScope = VALID_SCOPES.includes(raw?.factorScope as FactorScope)
      ? (raw?.factorScope as FactorScope)
      : this.defaultConfig.factorScope;
    const remainderMode = VALID_REMAINDER.includes(raw?.remainderMode as RemainderMode)
      ? (raw?.remainderMode as RemainderMode)
      : this.defaultConfig.remainderMode;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, factorScope, remainderMode, mode, roundSize };
  },
  describeConfig(config) {
    const rangeText =
      config.range === 10
        ? 'Faktoren bis 10'
        : config.factorScope === 'one-up-to-10'
          ? `Teiler bis 10, Ergebnis bis ${config.range}`
          : `beide Faktoren bis ${config.range}`;
    const remText = config.remainderMode === 'with-remainder' ? 'mit Rest' : 'ohne Rest';
    return `${rangeText} · ${remText}`;
  },
  buildHint(task) {
    return buildDivisionHint(task);
  },
  matchesConfig(taskTags, config) {
    if (!taskTags.includes(`range:${config.range}`)) return false;
    if (config.range > 10 && !taskTags.includes(`scope:${config.factorScope}`)) return false;
    if (config.remainderMode === 'exact' && !taskTags.includes('remainder:exact')) return false;
    if (config.remainderMode === 'with-remainder' && !taskTags.includes('remainder:enabled')) return false;
    return true;
  },
  generateTask(config, rng = Math.random) {
    let divisor: number;
    let quotient: number;

    if (config.range === 10) {
      divisor = randInt(config.remainderMode === 'with-remainder' ? 2 : 1, 10, rng);
      quotient = randInt(1, 10, rng);
    } else if (config.factorScope === 'one-up-to-10') {
      divisor = randInt(2, 10, rng);
      quotient = randInt(11, config.range, rng);
    } else {
      divisor = randInt(2, config.range, rng);
      quotient = randInt(2, config.range, rng);
    }

    const withRemainderEnabled = config.remainderMode === 'with-remainder';
    let remainder = 0;
    if (withRemainderEnabled && divisor > 1) {
      // ~75% with actual remainder > 0, ~25% exact so kids genuinely check the remainder
      remainder = rng() < 0.75 ? randInt(1, divisor - 1, rng) : 0;
    }

    const dividend = divisor * quotient + remainder;
    const tags = [
      `range:${config.range}`,
      withRemainderEnabled ? 'remainder:enabled' : 'remainder:exact',
    ];
    if (config.range > 10) {
      tags.push(`scope:${config.factorScope}`);
    } else if (divisor <= 10) {
      tags.push(`row:${divisor}`);
    }

    const difficultyBaseMs =
      config.range === 10
        ? withRemainderEnabled
          ? 14000
          : 10000
        : config.factorScope === 'one-up-to-10'
          ? 20000
          : 30000;

    return {
      taskKey: `division:${dividend}/${divisor}:r${config.range}:${withRemainderEnabled ? 'rem' : 'exact'}`,
      moduleId: 'division',
      operandA: dividend,
      operandB: divisor,
      operator: '÷',
      expectedAnswer: quotient,
      expectedRemainder: remainder,
      needsRemainderInput: withRemainderEnabled,
      tags,
      hintText: buildDivisionHint({
        operandA: dividend,
        operandB: divisor,
        expectedAnswer: quotient,
        expectedRemainder: remainder,
      }),
      difficultyBaseMs,
    };
  },
};

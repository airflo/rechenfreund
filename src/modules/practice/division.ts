import {
  DivisionConfig,
  FactorScope,
  MulDivRange,
  PracticeModuleDefinition,
  PracticeTask,
  RemainderMode,
} from '../types';

const VALID_RANGES: MulDivRange[] = [100, 1000, 10000];
const VALID_SCOPES: FactorScope[] = ['one-up-to-10', 'both-large'];
const VALID_REMAINDER: RemainderMode[] = ['exact', 'with-remainder'];

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function normalizeMulDivRange(
  raw: Record<string, unknown> | null | undefined,
  factorScope: FactorScope,
  fallback: MulDivRange,
): MulDivRange {
  const rawRange = raw?.range;
  if (raw?.rangeModel === 'zahlenraum') {
    return VALID_RANGES.includes(rawRange as MulDivRange) ? (rawRange as MulDivRange) : fallback;
  }
  if (rawRange === 10) return 100;
  if (rawRange === 20) return 1000;
  if (rawRange === 100) return factorScope === 'both-large' ? 10000 : 1000;
  if (VALID_RANGES.includes(rawRange as MulDivRange)) return rawRange as MulDivRange;
  return fallback;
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
  subtitle: 'Dividieren im gewählten Zahlenraum',
  symbol: '÷',
  accentColor: '#7D6BB3',
  accentSoft: '#EFEBF8',
  defaultConfig: {
    range: 100,
    rangeModel: 'zahlenraum',
    factorScope: 'one-up-to-10',
    remainderMode: 'exact',
    mode: 'round',
    roundSize: 8,
  },
  normalizeConfig(raw) {
    const factorScope = VALID_SCOPES.includes(raw?.factorScope as FactorScope)
      ? (raw?.factorScope as FactorScope)
      : this.defaultConfig.factorScope;
    const range = normalizeMulDivRange(raw, factorScope, this.defaultConfig.range);
    const remainderMode = VALID_REMAINDER.includes(raw?.remainderMode as RemainderMode)
      ? (raw?.remainderMode as RemainderMode)
      : this.defaultConfig.remainderMode;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, rangeModel: 'zahlenraum', factorScope, remainderMode, mode, roundSize };
  },
  describeConfig(config) {
    const base = `Zahlenraum bis ${config.range.toLocaleString('de-DE')}`;
    const remText = config.remainderMode === 'with-remainder' ? 'mit Rest' : 'ohne Rest';
    if (config.range === 100) {
      return `${base} · ${remText}`;
    }
    const scopeText =
      config.factorScope === 'one-up-to-10' ? 'Teiler bis 10' : 'größere Teiler';
    return `${base} · ${scopeText} · ${remText}`;
  },
  buildHint(task) {
    return buildDivisionHint(task);
  },
  matchesConfig(taskTags, config) {
    const hasZrTag = taskTags.some((t) => t.startsWith('zr:'));
    if (hasZrTag) {
      if (!taskTags.includes(`zr:${config.range}`)) return false;
    } else if (config.range === 100 && config.remainderMode === 'exact') {
      // Legacy exact division in range:10 always had dividend <= 100
      if (!taskTags.includes('range:10')) return false;
    } else {
      return false;
    }

    if (config.range > 100 && !taskTags.includes(`scope:${config.factorScope}`)) return false;
    if (config.remainderMode === 'exact' && !taskTags.includes('remainder:exact')) return false;
    if (config.remainderMode === 'with-remainder' && !taskTags.includes('remainder:enabled')) return false;
    return true;
  },
  generateTask(config, rng = Math.random) {
    const withRemainderEnabled = config.remainderMode === 'with-remainder';
    let divisor: number;
    let quotient: number;

    if (config.range === 100) {
      divisor = randInt(withRemainderEnabled ? 2 : 1, 10, rng);
      const maxQ = Math.min(10, Math.floor(100 / divisor));
      quotient = randInt(1, maxQ, rng);
    } else if (config.factorScope === 'one-up-to-10') {
      divisor = randInt(2, 10, rng);
      const maxQ = Math.floor(config.range / divisor);
      const minQ =
        config.range === 1000 ? 11 : Math.min(maxQ, Math.max(11, Math.floor(1000 / divisor) + 1));
      quotient = randInt(minQ, maxQ, rng);
    } else if (config.range === 1000) {
      divisor = randInt(11, 45, rng);
      const maxQ = Math.floor(1000 / divisor);
      quotient = randInt(2, Math.max(2, maxQ), rng);
    } else {
      // Zahlenraum bis 10.000, größere Teiler
      divisor = randInt(11, 99, rng);
      const maxQ = Math.min(100, Math.floor(10000 / divisor));
      const minQ = Math.min(maxQ, Math.max(11, Math.floor(1000 / divisor) + 1));
      quotient = randInt(minQ, maxQ, rng);
    }

    let remainder = 0;
    if (withRemainderEnabled && divisor > 1) {
      // Ensure dividend = divisor * quotient + remainder stays strictly <= config.range
      let maxRem = Math.min(divisor - 1, config.range - divisor * quotient);
      if (maxRem < 1 && quotient > 1) {
        quotient -= 1;
        maxRem = Math.min(divisor - 1, config.range - divisor * quotient);
      }
      if (maxRem >= 1 && rng() < 0.75) {
        remainder = randInt(1, maxRem, rng);
      }
    }

    const dividend = divisor * quotient + remainder;
    const tags = [
      `zr:${config.range}`,
      withRemainderEnabled ? 'remainder:enabled' : 'remainder:exact',
    ];
    if (config.range > 100) {
      tags.push(`scope:${config.factorScope}`);
    } else if (divisor <= 10) {
      tags.push(`row:${divisor}`);
    }

    const difficultyBaseMs =
      config.range === 100
        ? withRemainderEnabled
          ? 14000
          : 10000
        : config.factorScope === 'one-up-to-10'
          ? 20000
          : 30000;

    return {
      taskKey: `division:${dividend}/${divisor}:zr${config.range}:${withRemainderEnabled ? 'rem' : 'exact'}`,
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

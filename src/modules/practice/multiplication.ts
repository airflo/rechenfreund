import {
  FactorScope,
  MulDivRange,
  MultiplicationConfig,
  PracticeModuleDefinition,
  PracticeTask,
} from '../types';

const VALID_RANGES: MulDivRange[] = [100, 1000, 10000];
const VALID_SCOPES: FactorScope[] = ['one-up-to-10', 'both-large'];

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
  // Backwards-compatible migration from legacy factor-based ranges (10 / 20 / 100)
  if (rawRange === 10) return 100;
  if (rawRange === 20) return 1000;
  if (rawRange === 100) return factorScope === 'both-large' ? 10000 : 1000;
  if (VALID_RANGES.includes(rawRange as MulDivRange)) return rawRange as MulDivRange;
  return fallback;
}

function buildMultiplicationHint(
  task: Pick<PracticeTask, 'operandA' | 'operandB' | 'expectedAnswer'>,
): string {
  const { operandA: a, operandB: b } = task;
  if (a <= 10 && b <= 10) {
    if (a > 5) {
      return `Tipp: Nutze die Königsaufgabe 5 × ${b} = ${5 * b} und rechne noch ${a - 5} × ${b} dazu.`;
    }
    if (b > 5) {
      return `Tipp: Nutze die Königsaufgabe ${a} × 5 = ${a * 5} und rechne noch ${a} × ${b - 5} dazu.`;
    }
    return `Tipp: ${a} × ${b} bedeutet ${a}-mal die ${b} zusammenzählen.`;
  }

  const small = Math.min(a, b);
  const big = Math.max(a, b);
  const tens = Math.floor(big / 10) * 10;
  const ones = big % 10;
  if (tens > 0 && ones > 0) {
    return `Tipp: Zerlege die ${big}: Erst ${small} × ${tens} = ${small * tens}, dann ${small} × ${ones} = ${small * ones} dazuzählen.`;
  }
  return `Tipp: Rechne erst mit der einfachen Zahl ohne Null und hänge die Null wieder an.`;
}

export const multiplicationModule: PracticeModuleDefinition<MultiplicationConfig> = {
  id: 'multiplication',
  kind: 'practice',
  title: 'Malrechnen',
  shortTitle: 'Mal',
  subtitle: 'Multiplizieren im gewählten Zahlenraum',
  symbol: '×',
  accentColor: '#4E89BE',
  accentSoft: '#E7F1FA',
  defaultConfig: {
    range: 100,
    rangeModel: 'zahlenraum',
    factorScope: 'one-up-to-10',
    focusRow: null,
    mode: 'round',
    roundSize: 8,
  },
  normalizeConfig(raw) {
    const factorScope = VALID_SCOPES.includes(raw?.factorScope as FactorScope)
      ? (raw?.factorScope as FactorScope)
      : this.defaultConfig.factorScope;
    const range = normalizeMulDivRange(raw, factorScope, this.defaultConfig.range);
    const rawRow = raw?.focusRow;
    const focusRow =
      range === 100 && typeof rawRow === 'number' && Number.isInteger(rawRow) && rawRow >= 1 && rawRow <= 10
        ? rawRow
        : null;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, rangeModel: 'zahlenraum', factorScope, focusRow, mode, roundSize };
  },
  describeConfig(config) {
    const base = `Zahlenraum bis ${config.range.toLocaleString('de-DE')}`;
    if (config.range === 100) {
      return config.focusRow ? `${base} · ${config.focusRow}er-Reihe` : `${base} (Kleines 1×1)`;
    }
    const scopeLabel =
      config.factorScope === 'one-up-to-10' ? 'ein Faktor bis 10' : 'beide Faktoren größer';
    return `${base} · ${scopeLabel}`;
  },
  buildHint(task) {
    return buildMultiplicationHint(task);
  },
  matchesConfig(taskTags, config) {
    const hasZrTag = taskTags.some((t) => t.startsWith('zr:'));
    if (hasZrTag) {
      if (!taskTags.includes(`zr:${config.range}`)) return false;
    } else if (config.range === 100) {
      // Legacy Kleines 1×1 cards used range:10 and always stayed <= 100
      if (!taskTags.includes('range:10')) return false;
    } else {
      return false;
    }

    if (config.range === 100 && config.focusRow) {
      return taskTags.includes(`row:${config.focusRow}`);
    }
    if (config.range > 100) {
      return taskTags.includes(`scope:${config.factorScope}`);
    }
    return true;
  },
  generateTask(config, rng = Math.random) {
    let a: number;
    let b: number;

    if (config.range === 100) {
      if (config.focusRow) {
        const other = randInt(1, 10, rng);
        if (rng() < 0.5) {
          a = other;
          b = config.focusRow;
        } else {
          a = config.focusRow;
          b = other;
        }
      } else {
        a = randInt(1, 10, rng);
        b = randInt(1, 10, rng);
      }
    } else if (config.factorScope === 'one-up-to-10') {
      const small = randInt(2, 10, rng);
      const maxLarge = Math.floor(config.range / small);
      const minLarge =
        config.range === 1000 ? 11 : Math.min(maxLarge, Math.max(11, Math.floor(1000 / small) + 1));
      const large = randInt(minLarge, maxLarge, rng);
      if (rng() < 0.5) {
        a = small;
        b = large;
      } else {
        a = large;
        b = small;
      }
    } else if (config.range === 1000) {
      const first = randInt(11, 45, rng);
      const maxSecond = Math.floor(1000 / first);
      const second = randInt(11, Math.max(11, maxSecond), rng);
      if (rng() < 0.5) {
        a = first;
        b = second;
      } else {
        a = second;
        b = first;
      }
    } else {
      // Zahlenraum bis 10.000, beide Faktoren größer als 10
      const first = randInt(11, 100, rng);
      const maxSecond = Math.min(100, Math.floor(10000 / first));
      const minSecond = Math.min(maxSecond, Math.max(11, Math.floor(1000 / first) + 1));
      const second = randInt(minSecond, maxSecond, rng);
      if (rng() < 0.5) {
        a = first;
        b = second;
      } else {
        a = second;
        b = first;
      }
    }

    const expectedAnswer = a * b;
    const tags = [`zr:${config.range}`];
    if (config.range > 100) {
      tags.push(`scope:${config.factorScope}`);
    } else {
      tags.push(`row:${a}`);
      if (b !== a) tags.push(`row:${b}`);
    }

    const difficultyBaseMs =
      config.range === 100
        ? 9000
        : config.factorScope === 'one-up-to-10'
          ? 18000
          : 28000;

    return {
      taskKey: `multiplication:${a}x${b}:zr${config.range}:${config.range > 100 ? config.factorScope : 'std'}`,
      moduleId: 'multiplication',
      operandA: a,
      operandB: b,
      operator: '×',
      expectedAnswer,
      needsRemainderInput: false,
      tags,
      hintText: buildMultiplicationHint({ operandA: a, operandB: b, expectedAnswer }),
      difficultyBaseMs,
    };
  },
};

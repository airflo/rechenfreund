import {
  FactorScope,
  MulDivRange,
  MultiplicationConfig,
  PracticeModuleDefinition,
  PracticeTask,
} from '../types';

const VALID_RANGES: MulDivRange[] = [10, 20, 100];
const VALID_SCOPES: FactorScope[] = ['one-up-to-10', 'both-large'];

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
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
  subtitle: 'Kleines & großes Einmaleins',
  symbol: '×',
  accentColor: '#4E89BE',
  accentSoft: '#E7F1FA',
  defaultConfig: {
    range: 10,
    factorScope: 'one-up-to-10',
    focusRow: null,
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
    const rawRow = raw?.focusRow;
    const focusRow =
      range === 10 && typeof rawRow === 'number' && Number.isInteger(rawRow) && rawRow >= 1 && rawRow <= 10
        ? rawRow
        : null;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, factorScope, focusRow, mode, roundSize };
  },
  describeConfig(config) {
    if (config.range === 10) {
      return config.focusRow ? `${config.focusRow}er-Reihe (bis 10)` : 'Faktoren bis 10 (Kleines 1×1)';
    }
    const scopeLabel =
      config.factorScope === 'one-up-to-10'
        ? `1 Faktor bis 10, 1 bis ${config.range}`
        : `beide Faktoren bis ${config.range}`;
    return scopeLabel;
  },
  buildHint(task) {
    return buildMultiplicationHint(task);
  },
  matchesConfig(taskTags, config) {
    if (!taskTags.includes(`range:${config.range}`)) return false;
    if (config.range === 10 && config.focusRow) {
      return taskTags.includes(`row:${config.focusRow}`);
    }
    if (config.range > 10) {
      return taskTags.includes(`scope:${config.factorScope}`);
    }
    return true;
  },
  generateTask(config, rng = Math.random) {
    let a: number;
    let b: number;

    if (config.range === 10) {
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
      const large = randInt(11, config.range, rng);
      if (rng() < 0.5) {
        a = small;
        b = large;
      } else {
        a = large;
        b = small;
      }
    } else {
      // Both factors up to range (at least 2 so it stays engaging)
      a = randInt(2, config.range, rng);
      b = randInt(2, config.range, rng);
    }

    const expectedAnswer = a * b;
    const tags = [`range:${config.range}`];
    if (config.range > 10) {
      tags.push(`scope:${config.factorScope}`);
    } else {
      tags.push(`row:${a}`);
      if (b !== a) tags.push(`row:${b}`);
    }

    const difficultyBaseMs =
      config.range === 10
        ? 9000
        : config.factorScope === 'one-up-to-10'
          ? 18000
          : 28000;

    return {
      taskKey: `multiplication:${a}x${b}:r${config.range}:${config.range > 10 ? config.factorScope : 'std'}`,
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

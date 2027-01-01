import { AddSubConfig, AddSubRange, CarryMode, PracticeModuleDefinition, PracticeTask } from '../types';

const VALID_RANGES: AddSubRange[] = [10, 100, 1000];
const VALID_CARRY: CarryMode[] = ['mixed', 'without', 'with'];

export function hasAdditionCarry(a: number, b: number, range: AddSubRange): boolean {
  if (range === 10) {
    return a + b > 10;
  }
  let x = a;
  let y = b;
  let carry = 0;
  while (x > 0 || y > 0) {
    const sum = (x % 10) + (y % 10) + carry;
    if (sum >= 10) {
      return true;
    }
    carry = Math.floor(sum / 10);
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function buildAdditionHint(
  task: Pick<PracticeTask, 'operandA' | 'operandB' | 'expectedAnswer'>,
): string {
  const { operandA: a, operandB: b } = task;
  const big = Math.max(a, b);
  const small = Math.min(a, b);

  if (big < 10 && big + small > 10) {
    const toTen = 10 - big;
    const rest = small - toTen;
    return `Tipp: Rechne erst bis zur 10: ${big} + ${toTen} = 10, und dann noch + ${rest}.`;
  }

  if (big >= 10 && small >= 10) {
    const tens = Math.floor(small / 10) * 10;
    const ones = small % 10;
    if (ones === 0) {
      return `Tipp: Zähle einfach in Zehnerschritten weiter: ${big} + ${tens}.`;
    }
    return `Tipp: Zerlege die zweite Zahl: Erst ${big} + ${tens} = ${big + tens}, dann noch + ${ones}.`;
  }

  if (big >= 10 && (big % 10) + small > 10) {
    const toNextTen = 10 - (big % 10);
    const nextTen = big + toNextTen;
    const rest = small - toNextTen;
    return `Tipp: Geh erst zum nächsten Zehner: ${big} + ${toNextTen} = ${nextTen}, dann noch + ${rest}.`;
  }

  return `Tipp: Starte bei der größeren Zahl ${big} und zähle ${small} Schritte weiter.`;
}

function generateWithoutCarry(range: AddSubRange, rng: () => number): [number, number] {
  if (range === 10) {
    const a = randInt(1, 9, rng);
    const b = randInt(1, 10 - a, rng);
    return [a, b];
  }

  // Construct digit by digit so no place ever sums to >= 10
  const digits = range === 100 ? 2 : 3;
  let a = 0;
  let b = 0;
  let mult = 1;
  for (let i = 0; i < digits; i++) {
    const isTop = i === digits - 1;
    const maxA = isTop ? 8 : 9;
    const da = randInt(isTop ? 1 : 0, maxA, rng);
    const maxB = 9 - da;
    const db = randInt(0, maxB, rng);
    a += da * mult;
    b += db * mult;
    mult *= 10;
  }
  if (b === 0) {
    const onesA = a % 10;
    if (onesA < 9) {
      b = randInt(1, 9 - onesA, rng);
    } else {
      a -= 1;
      b = 1;
    }
  }
  return [a, b];
}

function generateWithCarry(range: AddSubRange, rng: () => number): [number, number] {
  if (range === 10) {
    const a = randInt(2, 9, rng);
    const b = randInt(11 - a, 10, rng);
    return [a, b];
  }

  for (let attempt = 0; attempt < 120; attempt++) {
    const a = randInt(range === 100 ? 5 : 50, range - 1, rng);
    const b = randInt(range === 100 ? 5 : 25, range - 1, rng);
    if (hasAdditionCarry(a, b, range)) {
      return [a, b];
    }
  }

  // Guaranteed fallback with carry in the ones place
  const baseA = randInt(1, Math.floor(range / 10) - 1, rng) * 10;
  const baseB = randInt(1, Math.floor(range / 10) - 1, rng) * 10;
  const onesA = randInt(4, 9, rng);
  const onesB = randInt(10 - onesA, 9, rng);
  return [baseA + onesA, baseB + onesB];
}

export const additionModule: PracticeModuleDefinition<AddSubConfig> = {
  id: 'addition',
  kind: 'practice',
  title: 'Plusrechnen',
  shortTitle: 'Plus',
  subtitle: 'Summen in deinem Wunschbereich',
  symbol: '+',
  accentColor: '#3F8E67',
  accentSoft: '#E6F4EC',
  defaultConfig: {
    range: 10,
    carryMode: 'mixed',
    mode: 'round',
    roundSize: 8,
  },
  normalizeConfig(raw) {
    const range = VALID_RANGES.includes(raw?.range as AddSubRange)
      ? (raw?.range as AddSubRange)
      : this.defaultConfig.range;
    const carryMode = VALID_CARRY.includes(raw?.carryMode as CarryMode)
      ? (raw?.carryMode as CarryMode)
      : this.defaultConfig.carryMode;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, carryMode, mode, roundSize };
  },
  describeConfig(config) {
    const carryLabel =
      config.carryMode === 'without'
        ? 'ohne Übergang'
        : config.carryMode === 'with'
          ? 'mit Übergang'
          : 'gemischt';
    return `Summanden bis ${config.range.toLocaleString('de-DE')} · ${carryLabel}`;
  },
  buildHint(task) {
    return buildAdditionHint(task);
  },
  matchesConfig(taskTags, config) {
    if (!taskTags.includes(`range:${config.range}`)) return false;
    if (config.carryMode === 'without' && !taskTags.includes('carry:no')) return false;
    if (config.carryMode === 'with' && !taskTags.includes('carry:yes')) return false;
    return true;
  },
  generateTask(config, rng = Math.random) {
    let a: number;
    let b: number;

    if (config.carryMode === 'without') {
      [a, b] = generateWithoutCarry(config.range, rng);
    } else if (config.carryMode === 'with') {
      [a, b] = generateWithCarry(config.range, rng);
    } else {
      const wantCarry = rng() < 0.5;
      [a, b] = wantCarry
        ? generateWithCarry(config.range, rng)
        : generateWithoutCarry(config.range, rng);
    }

    const carry = hasAdditionCarry(a, b, config.range);
    const expectedAnswer = a + b;
    const difficultyBaseMs = config.range === 10 ? 8000 : config.range === 100 ? 15000 : 25000;

    return {
      taskKey: `addition:${a}+${b}:r${config.range}`,
      moduleId: 'addition',
      operandA: a,
      operandB: b,
      operator: '+',
      expectedAnswer,
      needsRemainderInput: false,
      tags: [`range:${config.range}`, carry ? 'carry:yes' : 'carry:no'],
      hintText: buildAdditionHint({ operandA: a, operandB: b, expectedAnswer }),
      difficultyBaseMs,
    };
  },
};

import { AddSubConfig, AddSubRange, CarryMode, PracticeModuleDefinition, PracticeTask } from '../types';

const VALID_RANGES: AddSubRange[] = [10, 20, 100, 1000];
const VALID_CARRY: CarryMode[] = ['mixed', 'without', 'with'];

export function hasSubtractionBorrow(a: number, b: number): boolean {
  // Within Zahlenraum bis 10 (including 10 - b), there is no Zehnerübergang across a lower ten
  if (a <= 10) {
    return false;
  }
  let x = a;
  let y = b;
  let borrow = 0;
  while (x > 0 || y > 0) {
    const dx = (x % 10) - borrow;
    const dy = y % 10;
    if (dx < dy) {
      return true;
    }
    borrow = 0;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function buildSubtractionHint(
  task: Pick<PracticeTask, 'operandA' | 'operandB' | 'expectedAnswer'>,
): string {
  const { operandA: a, operandB: b } = task;
  const onesA = a % 10;

  if (a > 10 && b < 10 && onesA < b && onesA > 0) {
    const toTen = onesA;
    const rest = b - toTen;
    return `Tipp: Geh erst zurück zum Zehner: ${a} − ${toTen} = ${a - toTen}, dann noch − ${rest}.`;
  }

  if (b >= 10) {
    const tens = Math.floor(b / 10) * 10;
    const ones = b % 10;
    if (ones === 0) {
      return `Tipp: Gehe in Zehnerschritten zurück: ${a} − ${tens}.`;
    }
    return `Tipp: Zerlege die zweite Zahl: Erst ${a} − ${tens} = ${a - tens}, dann noch − ${ones}.`;
  }

  return `Tipp: Du kannst auch rückwärts zählen: Von ${a} genau ${b} Schritte zurück.`;
}

function generateWithoutBorrow(range: AddSubRange, rng: () => number): [number, number] {
  if (range === 10) {
    const a = randInt(2, 10, rng);
    const b = randInt(1, a - 1, rng);
    return [a, b];
  }

  if (range === 20) {
    if (rng() < 0.75) {
      const a = randInt(11, 19, rng);
      const onesA = a % 10;
      if (rng() < 0.65) {
        const b = randInt(1, onesA, rng);
        return [a, b];
      }
      const b = onesA >= 2 ? randInt(10, 10 + onesA - 1, rng) : 10;
      return [a, b];
    }
    const a = randInt(2, 10, rng);
    const b = randInt(1, a - 1, rng);
    return [a, b];
  }

  const digits = range === 100 ? 2 : 3;
  let a = 0;
  let b = 0;
  let mult = 1;
  for (let i = 0; i < digits; i++) {
    const isTop = i === digits - 1;
    const da = randInt(isTop ? 2 : 1, 9, rng);
    const db = randInt(0, da, rng);
    a += da * mult;
    b += db * mult;
    mult *= 10;
  }
  if (b === 0 || b === a) {
    const onesA = a % 10;
    b = onesA >= 1 ? randInt(1, onesA, rng) : 10;
    if (b >= a) {
      a = Math.min(range - 1, b + 10);
    }
  }
  return [a, b];
}

function generateWithBorrow(range: AddSubRange, rng: () => number): [number, number] {
  if (range === 10) {
    // Borrow across 10 is impossible within Zahlenraum bis 10
    return generateWithoutBorrow(10, rng);
  }

  if (range === 20) {
    // Classic 1st/2nd-grade Zehnerübergang downwards within Zahlenraum bis 20 (e.g. 14 − 6 = 8, 20 − 4 = 16)
    if (rng() < 0.15) {
      const b = randInt(1, 9, rng);
      return [20, b];
    }
    const a = randInt(11, 18, rng);
    const minB = a - 9;
    const b = randInt(minB, 9, rng);
    return [a, b];
  }

  for (let attempt = 0; attempt < 150; attempt++) {
    const a = randInt(range === 100 ? 20 : 120, range, rng);
    const b = randInt(range === 100 ? 5 : 25, a - 1, rng);
    if (hasSubtractionBorrow(a, b)) {
      return [a, b];
    }
  }

  // Guaranteed fallback with borrow in ones place
  const tensA = randInt(2, Math.floor(range / 10) - 1, rng);
  const tensB = randInt(0, tensA - 1, rng);
  const onesA = randInt(0, 7, rng);
  const onesB = randInt(onesA + 1, 9, rng);
  return [tensA * 10 + onesA, tensB * 10 + onesB];
}

export const subtractionModule: PracticeModuleDefinition<AddSubConfig> = {
  id: 'subtraction',
  kind: 'practice',
  title: 'Minusrechnen',
  shortTitle: 'Minus',
  subtitle: 'Subtrahieren im gewählten Zahlenraum',
  symbol: '−',
  accentColor: '#D47B55',
  accentSoft: '#FBECE5',
  defaultConfig: {
    range: 10,
    carryMode: 'without',
    mode: 'round',
    roundSize: 8,
  },
  normalizeConfig(raw) {
    const range = VALID_RANGES.includes(raw?.range as AddSubRange)
      ? (raw?.range as AddSubRange)
      : this.defaultConfig.range;
    const rawCarry = VALID_CARRY.includes(raw?.carryMode as CarryMode)
      ? (raw?.carryMode as CarryMode)
      : range === 10
        ? 'without'
        : 'mixed';
    const carryMode: CarryMode = range === 10 ? 'without' : rawCarry;
    const mode = raw?.mode === 'free' || raw?.mode === 'round' ? raw.mode : this.defaultConfig.mode;
    const roundSize =
      raw?.roundSize === 8 || raw?.roundSize === 10 || raw?.roundSize === 12
        ? raw.roundSize
        : this.defaultConfig.roundSize;
    return { range, carryMode, mode, roundSize };
  },
  describeConfig(config) {
    const base = `Zahlenraum bis ${config.range.toLocaleString('de-DE')}`;
    if (config.range === 10) {
      return base;
    }
    const carryLabel =
      config.carryMode === 'without'
        ? 'ohne Übergang'
        : config.carryMode === 'with'
          ? 'mit Übergang'
          : 'gemischt';
    return `${base} · ${carryLabel}`;
  },
  buildHint(task) {
    return buildSubtractionHint(task);
  },
  matchesConfig(taskTags, config) {
    const hasZrTag = taskTags.some((t) => t.startsWith('zr:'));
    if (hasZrTag) {
      if (!taskTags.includes(`zr:${config.range}`)) return false;
    } else if (taskTags.includes('range:10') && taskTags.includes('carry:yes')) {
      // Legacy range:10 with borrow used 11..18 − b (belongs to Zahlenraum bis 20)
      if (config.range !== 20) return false;
    } else if (!taskTags.includes(`range:${config.range}`)) {
      return false;
    }
    if (config.carryMode === 'without' && !taskTags.includes('carry:no')) return false;
    if (config.carryMode === 'with' && !taskTags.includes('carry:yes')) return false;
    return true;
  },
  generateTask(config, rng = Math.random) {
    const effectiveCarryMode: CarryMode = config.range === 10 ? 'without' : config.carryMode;
    let a: number;
    let b: number;

    if (effectiveCarryMode === 'without') {
      [a, b] = generateWithoutBorrow(config.range, rng);
    } else if (effectiveCarryMode === 'with') {
      [a, b] = generateWithBorrow(config.range, rng);
    } else {
      const wantBorrow = rng() < 0.5;
      [a, b] = wantBorrow
        ? generateWithBorrow(config.range, rng)
        : generateWithoutBorrow(config.range, rng);
    }

    const borrow = hasSubtractionBorrow(a, b);
    const expectedAnswer = a - b;
    const difficultyBaseMs =
      config.range === 10 ? 8500 : config.range === 20 ? 10000 : config.range === 100 ? 16000 : 27000;

    return {
      taskKey: `subtraction:${a}-${b}:zr${config.range}`,
      moduleId: 'subtraction',
      operandA: a,
      operandB: b,
      operator: '−',
      expectedAnswer,
      needsRemainderInput: false,
      tags: [`zr:${config.range}`, `range:${config.range}`, borrow ? 'carry:yes' : 'carry:no'],
      hintText: buildSubtractionHint({ operandA: a, operandB: b, expectedAnswer }),
      difficultyBaseMs,
    };
  },
};

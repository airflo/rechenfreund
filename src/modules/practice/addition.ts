import { AddSubConfig, AddSubRange, CarryMode, PracticeModuleDefinition, PracticeTask } from '../types';

const VALID_RANGES: AddSubRange[] = [10, 20, 100, 1000];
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

  if (range === 20) {
    // Mostly second-ten additions without carry (e.g. 12 + 5 = 17), plus occasional <= 9 tasks
    if (rng() < 0.75) {
      const a = randInt(10, 18, rng);
      const maxB = Math.min(19 - a, 9 - (a % 10));
      const b = randInt(1, Math.max(1, maxB), rng);
      return rng() < 0.5 ? [a, b] : [b, a];
    }
    const a = randInt(1, 8, rng);
    const b = randInt(1, 9 - a, rng);
    return [a, b];
  }

  // Construct digit by digit so no place ever sums to >= 10 (automatically guarantees a + b <= range - 1)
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
    // Carry across 10 is impossible within Zahlenraum bis 10
    return generateWithoutCarry(10, rng);
  }

  if (range === 20) {
    // Classic 1st-grade Zehnerübergang within Zahlenraum bis 20 (e.g. 7 + 5 = 12, 8 + 8 = 16)
    const a = randInt(2, 9, rng);
    const b = randInt(11 - a, 9, rng);
    return [a, b];
  }

  const minA = range === 100 ? 12 : 50;
  const minB = range === 100 ? 3 : 25;
  const maxA = range - minB;

  for (let attempt = 0; attempt < 150; attempt++) {
    const a = randInt(minA, maxA, rng);
    const b = randInt(minB, range - a, rng);
    if (a + b <= range && hasAdditionCarry(a, b, range)) {
      return [a, b];
    }
  }

  // Guaranteed fallback with ones-place carry and a + b <= range
  if (range === 100) {
    const tensA = randInt(1, 7, rng);
    const tensB = randInt(0, 8 - tensA, rng);
    const onesA = randInt(2, 9, rng);
    const onesB = randInt(10 - onesA, 9, rng);
    return [tensA * 10 + onesA, tensB * 10 + onesB];
  }

  const hundredsA = randInt(1, 7, rng);
  const hundredsB = randInt(0, 8 - hundredsA, rng);
  const tensA = randInt(0, 8, rng);
  const tensB = randInt(0, 8 - tensA, rng);
  const onesA = randInt(2, 9, rng);
  const onesB = randInt(10 - onesA, 9, rng);
  return [hundredsA * 100 + tensA * 10 + onesA, hundredsB * 100 + tensB * 10 + onesB];
}

export const additionModule: PracticeModuleDefinition<AddSubConfig> = {
  id: 'addition',
  kind: 'practice',
  title: 'Plusrechnen',
  shortTitle: 'Plus',
  subtitle: 'Addieren im gewählten Zahlenraum',
  symbol: '+',
  accentColor: '#3F8E67',
  accentSoft: '#E6F4EC',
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
    return buildAdditionHint(task);
  },
  matchesConfig(taskTags, config) {
    const hasZrTag = taskTags.some((t) => t.startsWith('zr:'));
    if (hasZrTag) {
      if (!taskTags.includes(`zr:${config.range}`)) return false;
    } else {
      // Legacy cards without zr:* tag: only without-carry sums were guaranteed <= range
      if (!taskTags.includes(`range:${config.range}`) || !taskTags.includes('carry:no')) {
        return false;
      }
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
      [a, b] = generateWithoutCarry(config.range, rng);
    } else if (effectiveCarryMode === 'with') {
      [a, b] = generateWithCarry(config.range, rng);
    } else {
      const wantCarry = rng() < 0.5;
      [a, b] = wantCarry
        ? generateWithCarry(config.range, rng)
        : generateWithoutCarry(config.range, rng);
    }

    const carry = hasAdditionCarry(a, b, config.range);
    const expectedAnswer = a + b;
    const difficultyBaseMs =
      config.range === 10 ? 7500 : config.range === 20 ? 9000 : config.range === 100 ? 15000 : 25000;

    return {
      taskKey: `addition:${a}+${b}:zr${config.range}`,
      moduleId: 'addition',
      operandA: a,
      operandB: b,
      operator: '+',
      expectedAnswer,
      needsRemainderInput: false,
      tags: [`zr:${config.range}`, `range:${config.range}`, carry ? 'carry:yes' : 'carry:no'],
      hintText: buildAdditionHint({ operandA: a, operandB: b, expectedAnswer }),
      difficultyBaseMs,
    };
  },
};

import { describe, expect, it } from 'vitest';
import { additionModule, hasAdditionCarry } from '../addition';
import { divisionModule } from '../division';
import { multiplicationModule } from '../multiplication';
import { hasSubtractionBorrow, subtractionModule } from '../subtraction';

describe('additionModule', () => {
  it.each([10, 20, 100, 1000] as const)(
    'keeps all operands and results within Zahlenraum %i for without-carry',
    (range) => {
      const cfg = additionModule.normalizeConfig({ range, carryMode: 'without' });
      for (let i = 0; i < 200; i++) {
        const task = additionModule.generateTask(cfg);
        expect(task.operandA).toBeGreaterThanOrEqual(1);
        expect(task.operandB).toBeGreaterThanOrEqual(1);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandB).toBeLessThanOrEqual(range);
        expect(task.expectedAnswer).toBe(task.operandA + task.operandB);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
        expect(hasAdditionCarry(task.operandA, task.operandB, range)).toBe(false);
        expect(task.tags).toContain(`zr:${range}`);
        expect(task.tags).toContain('carry:no');
      }
    },
  );

  it.each([20, 100, 1000] as const)(
    'keeps all operands and results within Zahlenraum %i for with-carry',
    (range) => {
      const cfg = additionModule.normalizeConfig({ range, carryMode: 'with' });
      for (let i = 0; i < 200; i++) {
        const task = additionModule.generateTask(cfg);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandB).toBeLessThanOrEqual(range);
        expect(task.expectedAnswer).toBe(task.operandA + task.operandB);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
        expect(hasAdditionCarry(task.operandA, task.operandB, range)).toBe(true);
        expect(task.tags).toContain(`zr:${range}`);
        expect(task.tags).toContain('carry:yes');
      }
    },
  );

  it('enforces Zahlenraum bis 10 strictly (normalizes carryMode to without and filters legacy overflow cards)', () => {
    const cfg = additionModule.normalizeConfig({ range: 10, carryMode: 'with' });
    expect(cfg.carryMode).toBe('without');
    expect(additionModule.describeConfig(cfg)).toBe('Zahlenraum bis 10');

    for (let i = 0; i < 200; i++) {
      const task = additionModule.generateTask(cfg);
      expect(task.expectedAnswer).toBeLessThanOrEqual(10);
    }

    // Legacy 8 + 8 = 16 card tagged range:10 + carry:yes must NOT match Zahlenraum bis 10
    expect(additionModule.matchesConfig(['range:10', 'carry:yes'], cfg)).toBe(false);
    expect(additionModule.matchesConfig(['range:10', 'carry:no'], cfg)).toBe(true);
  });

  it('preserves old partial configs safely across app updates', () => {
    const cfg = additionModule.normalizeConfig({ range: 100, unknownLegacyFlag: true });
    expect(cfg).toEqual({ range: 100, carryMode: 'mixed', mode: 'round', roundSize: 8 });
    expect(additionModule.describeConfig(cfg)).toBe('Zahlenraum bis 100 · gemischt');
  });
});

describe('subtractionModule', () => {
  it.each([10, 20, 100, 1000] as const)(
    'never produces negative results and stays within Zahlenraum %i for without-borrow',
    (range) => {
      const cfg = subtractionModule.normalizeConfig({ range, carryMode: 'without' });
      for (let i = 0; i < 200; i++) {
        const task = subtractionModule.generateTask(cfg);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandA).toBeGreaterThanOrEqual(task.operandB);
        expect(task.expectedAnswer).toBe(task.operandA - task.operandB);
        expect(task.expectedAnswer).toBeGreaterThanOrEqual(0);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
        expect(hasSubtractionBorrow(task.operandA, task.operandB)).toBe(false);
      }
    },
  );

  it.each([20, 100, 1000] as const)(
    'enforces with-borrow inside Zahlenraum %i',
    (range) => {
      const cfg = subtractionModule.normalizeConfig({ range, carryMode: 'with' });
      for (let i = 0; i < 200; i++) {
        const task = subtractionModule.generateTask(cfg);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandA).toBeGreaterThan(task.operandB);
        expect(task.expectedAnswer).toBe(task.operandA - task.operandB);
        expect(hasSubtractionBorrow(task.operandA, task.operandB)).toBe(true);
      }
    },
  );

  it('uses unified Zahlenraum descriptions and maps legacy range:10 borrow cards to Zahlenraum bis 20', () => {
    const zr10 = subtractionModule.normalizeConfig({ range: 10, carryMode: 'with' });
    expect(zr10.carryMode).toBe('without');
    expect(subtractionModule.describeConfig(zr10)).toBe('Zahlenraum bis 10');

    const zr20 = subtractionModule.normalizeConfig({ range: 20, carryMode: 'with' });
    expect(subtractionModule.describeConfig(zr20)).toBe('Zahlenraum bis 20 · mit Übergang');
    expect(subtractionModule.matchesConfig(['range:10', 'carry:yes'], zr10)).toBe(false);
    expect(subtractionModule.matchesConfig(['range:10', 'carry:yes'], zr20)).toBe(true);
  });
});

describe('multiplicationModule', () => {
  it('enforces product <= Zahlenraum for 100, 1000, and 10000 across factor scopes', () => {
    const zr100 = multiplicationModule.normalizeConfig({ range: 100, rangeModel: 'zahlenraum' });
    expect(multiplicationModule.describeConfig(zr100)).toBe('Zahlenraum bis 100 (Kleines 1×1)');
    for (let i = 0; i < 150; i++) {
      const task = multiplicationModule.generateTask(zr100);
      expect(task.operandA).toBeLessThanOrEqual(10);
      expect(task.operandB).toBeLessThanOrEqual(10);
      expect(task.expectedAnswer).toBe(task.operandA * task.operandB);
      expect(task.expectedAnswer).toBeLessThanOrEqual(100);
    }

    for (const range of [1000, 10000] as const) {
      const oneSmallCfg = multiplicationModule.normalizeConfig({
        range,
        rangeModel: 'zahlenraum',
        factorScope: 'one-up-to-10',
      });
      for (let i = 0; i < 150; i++) {
        const task = multiplicationModule.generateTask(oneSmallCfg);
        expect(Math.min(task.operandA, task.operandB)).toBeLessThanOrEqual(10);
        expect(Math.max(task.operandA, task.operandB)).toBeGreaterThanOrEqual(11);
        expect(task.expectedAnswer).toBe(task.operandA * task.operandB);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
      }

      const bothLargeCfg = multiplicationModule.normalizeConfig({
        range,
        rangeModel: 'zahlenraum',
        factorScope: 'both-large',
      });
      for (let i = 0; i < 150; i++) {
        const task = multiplicationModule.generateTask(bothLargeCfg);
        expect(task.operandA).toBeGreaterThanOrEqual(11);
        expect(task.operandB).toBeGreaterThanOrEqual(11);
        expect(task.expectedAnswer).toBe(task.operandA * task.operandB);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
      }
    }
  });

  it('supports focused 1x1 row practice and migrates legacy factor configs cleanly', () => {
    const legacyRow = multiplicationModule.normalizeConfig({ range: 10, focusRow: 7 });
    expect(legacyRow.range).toBe(100);
    expect(legacyRow.focusRow).toBe(7);
    expect(multiplicationModule.describeConfig(legacyRow)).toBe('Zahlenraum bis 100 · 7er-Reihe');

    for (let i = 0; i < 50; i++) {
      const task = multiplicationModule.generateTask(legacyRow);
      expect(task.operandA === 7 || task.operandB === 7).toBe(true);
      expect(task.expectedAnswer).toBeLessThanOrEqual(100);
    }

    expect(multiplicationModule.normalizeConfig({ range: 20 }).range).toBe(1000);
    expect(
      multiplicationModule.normalizeConfig({ range: 100, factorScope: 'both-large' }).range,
    ).toBe(10000);
  });
});

describe('divisionModule', () => {
  it('generates exact divisions within Zahlenraum 100, 1000, and 10000', () => {
    for (const range of [100, 1000, 10000] as const) {
      const cfg = divisionModule.normalizeConfig({
        range,
        rangeModel: 'zahlenraum',
        factorScope: 'one-up-to-10',
        remainderMode: 'exact',
      });
      for (let i = 0; i < 150; i++) {
        const task = divisionModule.generateTask(cfg);
        expect(task.needsRemainderInput).toBe(false);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandB).toBeLessThanOrEqual(10);
        expect(task.expectedAnswer).toBeLessThanOrEqual(range);
        expect(task.operandA % task.operandB).toBe(0);
        expect(task.operandA / task.operandB).toBe(task.expectedAnswer);
      }
    }
  });

  it('generates valid divisions with remainder strictly inside Zahlenraum bounds', () => {
    for (const range of [100, 1000, 10000] as const) {
      const cfg = divisionModule.normalizeConfig({
        range,
        rangeModel: 'zahlenraum',
        factorScope: 'both-large',
        remainderMode: 'with-remainder',
      });
      let sawNonZeroRemainder = false;
      for (let i = 0; i < 200; i++) {
        const task = divisionModule.generateTask(cfg);
        expect(task.needsRemainderInput).toBe(true);
        expect(task.operandA).toBeLessThanOrEqual(range);
        const rem = task.expectedRemainder ?? 0;
        expect(rem).toBeGreaterThanOrEqual(0);
        expect(rem).toBeLessThan(task.operandB);
        expect(task.expectedAnswer * task.operandB + rem).toBe(task.operandA);
        if (rem > 0) sawNonZeroRemainder = true;
      }
      expect(sawNonZeroRemainder).toBe(true);
    }

    // Legacy migration check
    expect(divisionModule.normalizeConfig({ range: 10 }).range).toBe(100);
    expect(divisionModule.normalizeConfig({ range: 20 }).range).toBe(1000);
    expect(divisionModule.normalizeConfig({ range: 100, factorScope: 'both-large' }).range).toBe(
      10000,
    );
  });
});

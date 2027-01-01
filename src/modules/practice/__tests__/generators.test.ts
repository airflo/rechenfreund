import { describe, expect, it } from 'vitest';
import { additionModule, hasAdditionCarry } from '../addition';
import { divisionModule } from '../division';
import { multiplicationModule } from '../multiplication';
import { hasSubtractionBorrow, subtractionModule } from '../subtraction';

describe('additionModule', () => {
  it.each([10, 100, 1000] as const)('respects without-carry for range %i', (range) => {
    const cfg = additionModule.normalizeConfig({ range, carryMode: 'without' });
    for (let i = 0; i < 200; i++) {
      const task = additionModule.generateTask(cfg);
      expect(task.operandA).toBeGreaterThanOrEqual(1);
      expect(task.operandB).toBeGreaterThanOrEqual(1);
      expect(task.operandA).toBeLessThanOrEqual(range);
      expect(task.operandB).toBeLessThanOrEqual(range);
      expect(task.expectedAnswer).toBe(task.operandA + task.operandB);
      expect(hasAdditionCarry(task.operandA, task.operandB, range)).toBe(false);
      expect(task.tags).toContain('carry:no');
    }
  });

  it.each([10, 100, 1000] as const)('respects with-carry for range %i', (range) => {
    const cfg = additionModule.normalizeConfig({ range, carryMode: 'with' });
    for (let i = 0; i < 200; i++) {
      const task = additionModule.generateTask(cfg);
      expect(task.expectedAnswer).toBe(task.operandA + task.operandB);
      expect(hasAdditionCarry(task.operandA, task.operandB, range)).toBe(true);
      expect(task.tags).toContain('carry:yes');
    }
  });

  it('preserves old partial configs safely across app updates', () => {
    const cfg = additionModule.normalizeConfig({ range: 100, unknownLegacyFlag: true });
    expect(cfg).toEqual({ range: 100, carryMode: 'mixed', mode: 'round', roundSize: 8 });
  });
});

describe('subtractionModule', () => {
  it.each([10, 100, 1000] as const)('never produces negative results and enforces without-borrow for range %i', (range) => {
    const cfg = subtractionModule.normalizeConfig({ range, carryMode: 'without' });
    for (let i = 0; i < 200; i++) {
      const task = subtractionModule.generateTask(cfg);
      expect(task.operandA).toBeGreaterThanOrEqual(task.operandB);
      expect(task.expectedAnswer).toBe(task.operandA - task.operandB);
      expect(task.expectedAnswer).toBeGreaterThanOrEqual(0);
      expect(hasSubtractionBorrow(task.operandA, task.operandB)).toBe(false);
    }
  });

  it.each([10, 100, 1000] as const)('enforces with-borrow for range %i', (range) => {
    const cfg = subtractionModule.normalizeConfig({ range, carryMode: 'with' });
    for (let i = 0; i < 200; i++) {
      const task = subtractionModule.generateTask(cfg);
      expect(task.operandA).toBeGreaterThan(task.operandB);
      expect(task.expectedAnswer).toBe(task.operandA - task.operandB);
      expect(hasSubtractionBorrow(task.operandA, task.operandB)).toBe(true);
    }
  });
});

describe('multiplicationModule', () => {
  it('enforces one-up-to-10 vs both-large factor scopes for range 20 and 100', () => {
    for (const range of [20, 100] as const) {
      const oneSmallCfg = multiplicationModule.normalizeConfig({
        range,
        factorScope: 'one-up-to-10',
      });
      for (let i = 0; i < 150; i++) {
        const task = multiplicationModule.generateTask(oneSmallCfg);
        const minF = Math.min(task.operandA, task.operandB);
        const maxF = Math.max(task.operandA, task.operandB);
        expect(minF).toBeLessThanOrEqual(10);
        expect(maxF).toBeLessThanOrEqual(range);
        expect(maxF).toBeGreaterThanOrEqual(11);
        expect(task.expectedAnswer).toBe(task.operandA * task.operandB);
      }

      const bothLargeCfg = multiplicationModule.normalizeConfig({
        range,
        factorScope: 'both-large',
      });
      for (let i = 0; i < 150; i++) {
        const task = multiplicationModule.generateTask(bothLargeCfg);
        expect(task.operandA).toBeLessThanOrEqual(range);
        expect(task.operandB).toBeLessThanOrEqual(range);
        expect(task.expectedAnswer).toBe(task.operandA * task.operandB);
      }
    }
  });

  it('supports focused 1x1 row practice', () => {
    const cfg = multiplicationModule.normalizeConfig({ range: 10, focusRow: 7 });
    for (let i = 0; i < 50; i++) {
      const task = multiplicationModule.generateTask(cfg);
      expect(task.operandA === 7 || task.operandB === 7).toBe(true);
      expect(task.operandA).toBeLessThanOrEqual(10);
      expect(task.operandB).toBeLessThanOrEqual(10);
    }
  });
});

describe('divisionModule', () => {
  it('generates exact divisions when remainderMode is exact', () => {
    const cfg = divisionModule.normalizeConfig({
      range: 100,
      factorScope: 'one-up-to-10',
      remainderMode: 'exact',
    });
    for (let i = 0; i < 150; i++) {
      const task = divisionModule.generateTask(cfg);
      expect(task.needsRemainderInput).toBe(false);
      expect(task.operandB).toBeLessThanOrEqual(10);
      expect(task.expectedAnswer).toBeLessThanOrEqual(100);
      expect(task.operandA % task.operandB).toBe(0);
      expect(task.operandA / task.operandB).toBe(task.expectedAnswer);
    }
  });

  it('generates valid divisions with remainder when enabled', () => {
    const cfg = divisionModule.normalizeConfig({
      range: 20,
      factorScope: 'one-up-to-10',
      remainderMode: 'with-remainder',
    });
    let sawNonZeroRemainder = false;
    for (let i = 0; i < 200; i++) {
      const task = divisionModule.generateTask(cfg);
      expect(task.needsRemainderInput).toBe(true);
      const rem = task.expectedRemainder ?? 0;
      expect(rem).toBeGreaterThanOrEqual(0);
      expect(rem).toBeLessThan(task.operandB);
      expect(task.expectedAnswer * task.operandB + rem).toBe(task.operandA);
      if (rem > 0) sawNonZeroRemainder = true;
    }
    expect(sawNonZeroRemainder).toBe(true);
  });
});

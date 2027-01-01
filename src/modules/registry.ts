import { learnEinmaleinsModule } from './learn/einmaleins';
import { learnVerliebteZahlenModule } from './learn/verliebteZahlen';
import { additionModule } from './practice/addition';
import { divisionModule } from './practice/division';
import { multiplicationModule } from './practice/multiplication';
import { subtractionModule } from './practice/subtraction';
import { LearnModuleDefinition, MathModuleDefinition, PracticeModuleDefinition } from './types';

/**
 * Central extensible registry of all practice and learning modules.
 * Adding a new math topic in a future version only requires registering
 * it here — existing IndexedDB settings and progress for other modules remain untouched.
 */
export const PRACTICE_MODULES: PracticeModuleDefinition<any>[] = [
  additionModule,
  subtractionModule,
  multiplicationModule,
  divisionModule,
];

export const LEARN_MODULES: LearnModuleDefinition[] = [
  learnEinmaleinsModule,
  learnVerliebteZahlenModule,
];

export const ALL_MODULES: MathModuleDefinition[] = [...PRACTICE_MODULES, ...LEARN_MODULES];

export function getPracticeModule(moduleId: string): PracticeModuleDefinition<any> | undefined {
  return PRACTICE_MODULES.find((m) => m.id === moduleId);
}

export function getLearnModule(moduleId: string): LearnModuleDefinition | undefined {
  return LEARN_MODULES.find((m) => m.id === moduleId);
}

export function getModuleTitle(moduleId: string): string {
  return ALL_MODULES.find((m) => m.id === moduleId)?.title ?? moduleId;
}

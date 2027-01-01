import { LearnModuleDefinition } from '../types';

export interface NumberPair {
  a: number;
  b: number;
  target: number;
}

export interface VerliebteZahlenUnit {
  unitKey: string;
  title: string;
  subtitle: string;
  target: number;
  showTenFrame: boolean;
  pairs: NumberPair[];
}

export const VERLIEBTE_ZAHLEN_UNITS: VerliebteZahlenUnit[] = [
  {
    unitKey: 'learn-verliebte-zahlen:bis-10',
    title: 'Verliebte Zahlen bis 10',
    subtitle: 'Welche zwei Zahlen ergeben zusammen immer genau 10?',
    target: 10,
    showTenFrame: true,
    pairs: Array.from({ length: 11 }, (_, a) => ({ a, b: 10 - a, target: 10 })),
  },
  {
    unitKey: 'learn-verliebte-zahlen:zehner-bis-100',
    title: 'Verliebte Zehner bis 100',
    subtitle: 'Mit den gleichen Partnern bis zur 100 rechnen!',
    target: 100,
    showTenFrame: false,
    pairs: Array.from({ length: 9 }, (_, i) => {
      const a = (i + 1) * 10;
      return { a, b: 100 - a, target: 100 };
    }),
  },
];

export const learnVerliebteZahlenModule: LearnModuleDefinition = {
  id: 'learn-verliebte-zahlen',
  kind: 'learn',
  title: 'Verliebte Zahlen',
  shortTitle: 'Partner zur 10',
  subtitle: 'Partnerzahlen mit Zehnerfeld entdecken',
  symbol: '10',
  accentColor: '#C96F8B',
  accentSoft: '#F9EAF0',
  totalUnits: VERLIEBTE_ZAHLEN_UNITS.length,
};

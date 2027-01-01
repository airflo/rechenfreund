import { LearnModuleDefinition } from '../types';

export interface EinmaleinsRow {
  row: number;
  unitKey: string;
  title: string;
  items: {
    factor: number;
    row: number;
    product: number;
    isAnchor: boolean; // Königsaufgaben: 1×, 2×, 5×, 10×
  }[];
}

export const EINMALEINS_ROWS: EinmaleinsRow[] = Array.from({ length: 10 }, (_, idx) => {
  const row = idx + 1;
  return {
    row,
    unitKey: `learn-einmaleins:row-${row}`,
    title: `${row}er-Reihe`,
    items: Array.from({ length: 10 }, (_, fIdx) => {
      const factor = fIdx + 1;
      return {
        factor,
        row,
        product: factor * row,
        isAnchor: factor === 1 || factor === 2 || factor === 5 || factor === 10,
      };
    }),
  };
});

export const learnEinmaleinsModule: LearnModuleDefinition = {
  id: 'learn-einmaleins',
  kind: 'learn',
  title: 'Kleines Einmaleins',
  shortTitle: '1×1 lernen',
  subtitle: 'Reihen anschauen, einprägen & abhaken',
  symbol: '1×1',
  accentColor: '#3B8A9C',
  accentSoft: '#E3F3F6',
  totalUnits: EINMALEINS_ROWS.length,
};

import { CompanionId } from '../storage/schema';

export const COMPANION_INFO: Record<
  CompanionId,
  { name: string; species: string; tagline: string }
> = {
  fox: {
    name: 'Fiete',
    species: 'Fuchs',
    tagline: 'Freut sich über jeden einzelnen Versuch.',
  },
  owl: {
    name: 'Mila',
    species: 'Eule',
    tagline: 'Hat immer einen schlauen Tipp parat.',
  },
  hedgehog: {
    name: 'Bruno',
    species: 'Igel',
    tagline: 'Mag es ganz gemütlich und ohne Eile.',
  },
  panda: {
    name: 'Lotta',
    species: 'Panda',
    tagline: 'Feiert kleine und große Erfolge mit dir.',
  },
  otter: {
    name: 'Emil',
    species: 'Otter',
    tagline: 'Bleibt bei kniffligen Aufgaben ganz gelassen.',
  },
};

const CORRECT_MESSAGES = [
  'Super gerechnet!',
  'Klasse gemacht!',
  'Genau richtig!',
  'Das hat wunderbar geklappt!',
  'Prima – weiter so in deinem Tempo!',
  'Stark gelöst!',
];

const ENCOURAGE_MESSAGES = [
  'Fast! Schau einfach noch mal in Ruhe hin.',
  'Kein Problem – probier es gerne noch einmal!',
  'Du bist nah dran. Nimm dir alle Zeit, die du brauchst.',
  'Noch ein Versuch – du schaffst das!',
  'Lass dir ruhig Zeit und rechne noch mal nach.',
];

const READY_MESSAGES = [
  'Nimm dir so viel Zeit, wie du möchtest.',
  'Ganz in Ruhe – es gibt keinen Zeitdruck.',
  'Welche Zahl passt hier?',
  'Ich rechne gerne mit dir mit!',
];

export function pickMessage(kind: 'correct' | 'encourage' | 'ready', index: number): string {
  const pool =
    kind === 'correct'
      ? CORRECT_MESSAGES
      : kind === 'encourage'
        ? ENCOURAGE_MESSAGES
        : READY_MESSAGES;
  return pool[Math.abs(index) % pool.length];
}

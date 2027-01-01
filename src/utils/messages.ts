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

const ENCOURAGE_NEUTRAL_MESSAGES = [
  'Noch nicht – probier es gerne noch einmal!',
  'Kein Problem – nimm dir ruhig Zeit und rechne noch mal nach.',
  'Noch ein Versuch – du schaffst das!',
  'Schau dir die Aufgabe einfach noch einmal in Ruhe an.',
];

const ENCOURAGE_CLOSE_MESSAGES = [
  'Fast! Du bist schon ganz nah dran.',
  'Du bist nah dran. Schau einfach noch mal in Ruhe hin.',
  'Ganz knapp vorbei – probier es gerne noch einmal!',
];

const READY_MESSAGES = [
  'Nimm dir so viel Zeit, wie du möchtest.',
  'Ganz in Ruhe – es gibt keinen Zeitdruck.',
  'Welche Zahl passt hier?',
  'Ich rechne gerne mit dir mit!',
];

export function pickMessage(
  kind: 'correct' | 'encourage' | 'encourage-close' | 'ready',
  index: number,
): string {
  const pool =
    kind === 'correct'
      ? CORRECT_MESSAGES
      : kind === 'encourage-close'
        ? ENCOURAGE_CLOSE_MESSAGES
        : kind === 'encourage'
          ? ENCOURAGE_NEUTRAL_MESSAGES
          : READY_MESSAGES;
  return pool[Math.abs(index) % pool.length];
}

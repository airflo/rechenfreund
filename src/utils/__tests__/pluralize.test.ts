import { describe, expect, it } from 'vitest';
import { formatCount, formatDueCardsHint, pluralize } from '../pluralize';
import { describeTopicCardBadge } from '../topicBadge';

describe('pluralize and formatCount', () => {
  it('handles 0, 1, and >1 correctly for Aufgaben, Lerntage, Reihen, Lösungen, bekannte Aufgaben, and Runden', () => {
    expect(formatCount(0, 'Aufgabe', 'Aufgaben')).toBe('0 Aufgaben');
    expect(formatCount(1, 'Aufgabe', 'Aufgaben')).toBe('1 Aufgabe');
    expect(formatCount(5, 'Aufgabe', 'Aufgaben')).toBe('5 Aufgaben');

    expect(formatCount(0, 'Lerntag', 'Lerntage')).toBe('0 Lerntage');
    expect(formatCount(1, 'Lerntag', 'Lerntage')).toBe('1 Lerntag');
    expect(formatCount(3, 'Lerntag', 'Lerntage')).toBe('3 Lerntage');

    expect(formatCount(0, 'Reihe', 'Reihen')).toBe('0 Reihen');
    expect(formatCount(1, 'Reihe', 'Reihen')).toBe('1 Reihe');
    expect(formatCount(10, 'Reihe', 'Reihen')).toBe('10 Reihen');

    expect(formatCount(0, 'Lösung', 'Lösungen')).toBe('0 Lösungen');
    expect(formatCount(1, 'Lösung', 'Lösungen')).toBe('1 Lösung');
    expect(formatCount(2, 'Lösung', 'Lösungen')).toBe('2 Lösungen');

    expect(pluralize(0, 'Übungsrunde', 'Übungsrunden')).toBe('Übungsrunden');
    expect(pluralize(1, 'Übungsrunde', 'Übungsrunden')).toBe('Übungsrunde');
    expect(pluralize(4, 'Übungsrunde', 'Übungsrunden')).toBe('Übungsrunden');

    expect(formatCount(0, 'bekannte Aufgabe', 'bekannte Aufgaben')).toBe('0 bekannte Aufgaben');
    expect(formatCount(1, 'bekannte Aufgabe', 'bekannte Aufgaben')).toBe('1 bekannte Aufgabe');
    expect(formatCount(7, 'bekannte Aufgabe', 'bekannte Aufgaben')).toBe('7 bekannte Aufgaben');
  });

  it('formats Zettelkasten due-cards hint with singular/plural verb agreement', () => {
    expect(formatDueCardsHint(1)).toBe(
      'Im Zettelkasten wartet 1 bekannte Aufgabe zur sanften Wiederholung.',
    );
    expect(formatDueCardsHint(2)).toBe(
      'Im Zettelkasten warten 2 bekannte Aufgaben zur sanften Wiederholung.',
    );
    expect(formatDueCardsHint(0)).toBe(
      'Im Zettelkasten warten 0 bekannte Aufgaben zur sanften Wiederholung.',
    );
  });
});

describe('describeTopicCardBadge', () => {
  it('shows "Starten" for unstarted topics and "Weiter" for active topics without cards yet', () => {
    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 0,
        solvedWithHintCards: 0,
        revealedCards: 0,
        hasActivePractice: false,
      }),
    ).toBe('Starten');

    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 0,
        solvedWithHintCards: 0,
        revealedCards: 0,
        hasActivePractice: true,
      }),
    ).toBe('Weiter');
  });

  it('uses consistent category labels across all card combinations', () => {
    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 3,
        solvedWithHintCards: 0,
        revealedCards: 0,
        hasActivePractice: false,
      }),
    ).toBe('3 selbst gelöst');

    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 0,
        solvedWithHintCards: 1,
        revealedCards: 1,
        hasActivePractice: false,
      }),
    ).toBe('1 mit Tipp gelöst · 1 Lösung angesehen');

    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 2,
        solvedWithHintCards: 1,
        revealedCards: 1,
        hasActivePractice: false,
      }),
    ).toBe('2 selbst gelöst · 1 mit Tipp gelöst · 1 Lösung angesehen');

    expect(
      describeTopicCardBadge({
        solvedWithoutHintCards: 0,
        solvedWithHintCards: 0,
        revealedCards: 2,
        hasActivePractice: false,
      }),
    ).toBe('2 Lösungen angesehen');
  });
});

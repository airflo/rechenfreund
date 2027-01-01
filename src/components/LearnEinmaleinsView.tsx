import { useEffect, useState } from 'react';
import { EINMALEINS_ROWS, EinmaleinsRow } from '../modules/learn/einmaleins';
import { getLearningProgressByModule, saveLearningUnitProgress } from '../storage/repository';
import { AppPreferences, LearningUnitProgress } from '../storage/schema';
import { playCelebrationSound } from '../utils/sound';
import { useScrollToTop } from '../utils/useScrollToTop';
import { AnimalCompanion } from './AnimalCompanion';
import { FireworksOverlay } from './FireworksOverlay';

interface LearnEinmaleinsViewProps {
  preferences: AppPreferences;
  selectedRowNumber?: number | null;
  onSelectRow?: (row: number | null) => void;
  onExit: () => void;
  onPracticeRow: (row: number) => void;
  onDataChanged: () => void;
}

export function LearnEinmaleinsView({
  preferences,
  selectedRowNumber = null,
  onSelectRow,
  onExit,
  onPracticeRow,
  onDataChanged,
}: LearnEinmaleinsViewProps) {
  const [progressMap, setProgressMap] = useState<Record<string, LearningUnitProgress>>({});
  const [localRowNumber, setLocalRowNumber] = useState<number | null>(selectedRowNumber);
  const [hideAnswers, setHideAnswers] = useState(false);
  const [revealedFactors, setRevealedFactors] = useState<Set<number>>(new Set());
  const [burstKey, setBurstKey] = useState(0);

  const effectiveRowNumber = onSelectRow ? selectedRowNumber : localRowNumber;
  const selectedRow =
    effectiveRowNumber !== null
      ? EINMALEINS_ROWS.find((r) => r.row === effectiveRowNumber) ?? null
      : null;

  useScrollToTop(selectedRow ? `row-${selectedRow.row}` : 'overview');

  useEffect(() => {
    setHideAnswers(false);
    setRevealedFactors(new Set());
  }, [effectiveRowNumber]);

  useEffect(() => {
    void getLearningProgressByModule('learn-einmaleins').then((items) => {
      const map: Record<string, LearningUnitProgress> = {};
      for (const item of items) {
        map[item.unitKey] = item;
      }
      setProgressMap(map);
    });
  }, []);

  const openRow = (row: EinmaleinsRow) => {
    if (onSelectRow) {
      onSelectRow(row.row);
    } else {
      setLocalRowNumber(row.row);
    }
    setHideAnswers(false);
    setRevealedFactors(new Set());

    const existing = progressMap[row.unitKey];
    const updated: LearningUnitProgress = {
      unitKey: row.unitKey,
      moduleId: 'learn-einmaleins',
      completed: existing?.completed ?? false,
      completedAt: existing?.completedAt ?? null,
      viewCount: (existing?.viewCount ?? 0) + 1,
      lastViewedAt: Date.now(),
    };
    setProgressMap((prev) => ({ ...prev, [row.unitKey]: updated }));
    void saveLearningUnitProgress(updated).then(() => onDataChanged());
  };

  const closeRow = () => {
    if (onSelectRow) {
      onSelectRow(null);
    } else {
      setLocalRowNumber(null);
    }
  };

  const toggleCompleted = (row: EinmaleinsRow) => {
    const existing = progressMap[row.unitKey];
    const nextCompleted = !(existing?.completed ?? false);
    const updated: LearningUnitProgress = {
      unitKey: row.unitKey,
      moduleId: 'learn-einmaleins',
      completed: nextCompleted,
      completedAt: nextCompleted ? Date.now() : null,
      viewCount: existing?.viewCount ?? 1,
      lastViewedAt: Date.now(),
    };
    setProgressMap((prev) => ({ ...prev, [row.unitKey]: updated }));
    void saveLearningUnitProgress(updated).then(() => onDataChanged());

    if (nextCompleted) {
      setBurstKey((k) => k + 1);
      playCelebrationSound(preferences.soundEnabled);
    }
  };

  const toggleRevealItem = (factor: number) => {
    if (!hideAnswers) return;
    setRevealedFactors((prev) => {
      const next = new Set(prev);
      if (next.has(factor)) next.delete(factor);
      else next.add(factor);
      return next;
    });
  };

  const completedCount = EINMALEINS_ROWS.filter((r) => progressMap[r.unitKey]?.completed).length;

  if (selectedRow) {
    const isDone = Boolean(progressMap[selectedRow.unitKey]?.completed);
    return (
      <>
        <FireworksOverlay burstKey={burstKey} intensity="small" disabled={preferences.reducedMotion} />
        <header className="top-bar">
          <button type="button" className="icon-btn" onClick={closeRow}>
            ← Alle Reihen
          </button>
          <span className="top-bar__title">{selectedRow.title}</span>
          <span style={{ inlineSize: '44px' }} />
        </header>

        <main className="main-content" style={{ paddingBottom: '32px' }}>
          <div className="companion-speech">
            <AnimalCompanion
              companion={preferences.companion}
              mood={isDone ? 'happy' : 'idle'}
              size={54}
            />
            <p className="companion-speech__bubble">
              Schau dir die {selectedRow.title} in Ruhe an. Gelb markiert sind die leichten
              Königsaufgaben (1×, 2×, 5×, 10×)!
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                setHideAnswers((h) => !h);
                setRevealedFactors(new Set());
              }}
            >
              {hideAnswers ? '👀 Alle Lösungen zeigen' : '🙈 Lösungen zum Selbst-Testen zudecken'}
            </button>
          </div>

          <div className="learn-list">
            {selectedRow.items.map((item) => {
              const isHidden = hideAnswers && !revealedFactors.has(item.factor);
              return (
                <button
                  key={item.factor}
                  type="button"
                  className={`learn-item ${item.isAnchor ? 'learn-item--anchor' : ''}`}
                  onClick={() => toggleRevealItem(item.factor)}
                  aria-label={`${item.factor} mal ${item.row} ist ${isHidden ? 'zugedeckt, antippen zum Aufdecken' : item.product}`}
                >
                  <span>
                    {item.factor} × {item.row} =
                  </span>
                  <span className={`learn-item__pill ${isHidden ? 'learn-item__pill--hidden' : ''}`}>
                    {isHidden ? '?' : item.product}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              className={isDone ? 'btn-secondary' : 'btn-primary'}
              onClick={() => toggleCompleted(selectedRow)}
            >
              {isDone ? '✓ Reihe ist abgehakt (erneut antippen zum Ändern)' : '✓ Diese Reihe habe ich mir eingeprägt'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onPracticeRow(selectedRow.row)}
            >
              🎯 Die {selectedRow.title} jetzt direkt üben
            </button>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={onExit}>
          ← Themen
        </button>
        <span className="top-bar__title">Kleines Einmaleins</span>
        <span style={{ inlineSize: '44px' }} />
      </header>

      <main className="main-content" style={{ paddingBottom: '32px' }}>
        <div className="companion-speech">
          <AnimalCompanion companion={preferences.companion} mood="idle" size={56} />
          <p className="companion-speech__bubble">
            Hier kannst du jede Reihe ganz ohne Stress anschauen und abhaken.{' '}
            {completedCount === 0 ? (
              <>
                Bisher <strong>0 von 10</strong> Reihen abgehakt.
              </>
            ) : (
              <>
                Schon <strong>{completedCount} von 10</strong> Reihen abgehakt!
              </>
            )}
          </p>
        </div>

        <div className="row-grid">
          {EINMALEINS_ROWS.map((row) => {
            const done = Boolean(progressMap[row.unitKey]?.completed);
            return (
              <button
                key={row.row}
                type="button"
                className={`row-tile ${done ? 'row-tile--done' : ''}`}
                onClick={() => openRow(row)}
              >
                <span className="row-tile__title">{row.title}</span>
                {done ? (
                  <span className="row-tile__status">
                    <span aria-hidden="true">✓</span> Abgehakt
                  </span>
                ) : (
                  <span className="row-tile__arrow" aria-hidden="true">
                    →
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </main>
    </>
  );
}

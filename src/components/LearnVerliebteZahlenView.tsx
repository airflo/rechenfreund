import { useEffect, useState } from 'react';
import { VERLIEBTE_ZAHLEN_UNITS, VerliebteZahlenUnit } from '../modules/learn/verliebteZahlen';
import { getLearningProgressByModule, saveLearningUnitProgress } from '../storage/repository';
import { AppPreferences, LearningUnitProgress } from '../storage/schema';
import { playCelebrationSound } from '../utils/sound';
import { useScrollToTop } from '../utils/useScrollToTop';
import { AnimalCompanion } from './AnimalCompanion';
import { FireworksOverlay } from './FireworksOverlay';

interface LearnVerliebteZahlenViewProps {
  preferences: AppPreferences;
  onExit: () => void;
  onDataChanged: () => void;
}

export function LearnVerliebteZahlenView({
  preferences,
  onExit,
  onDataChanged,
}: LearnVerliebteZahlenViewProps) {
  const [progressMap, setProgressMap] = useState<Record<string, LearningUnitProgress>>({});
  const [activeUnit, setActiveUnit] = useState<VerliebteZahlenUnit>(VERLIEBTE_ZAHLEN_UNITS[0]);
  const [hidePartner, setHidePartner] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<number>>(new Set());
  const [burstKey, setBurstKey] = useState(0);

  useScrollToTop(activeUnit.unitKey);

  useEffect(() => {
    void getLearningProgressByModule('learn-verliebte-zahlen').then((items) => {
      const map: Record<string, LearningUnitProgress> = {};
      for (const item of items) map[item.unitKey] = item;
      setProgressMap(map);
    });
  }, []);

  const toggleCompleted = (unit: VerliebteZahlenUnit) => {
    const existing = progressMap[unit.unitKey];
    const nextCompleted = !(existing?.completed ?? false);
    const updated: LearningUnitProgress = {
      unitKey: unit.unitKey,
      moduleId: 'learn-verliebte-zahlen',
      completed: nextCompleted,
      completedAt: nextCompleted ? Date.now() : null,
      viewCount: (existing?.viewCount ?? 0) + 1,
      lastViewedAt: Date.now(),
    };
    setProgressMap((prev) => ({ ...prev, [unit.unitKey]: updated }));
    void saveLearningUnitProgress(updated).then(() => onDataChanged());

    if (nextCompleted) {
      setBurstKey((k) => k + 1);
      playCelebrationSound(preferences.soundEnabled);
    }
  };

  const toggleReveal = (a: number) => {
    if (!hidePartner) return;
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(a)) next.delete(a);
      else next.add(a);
      return next;
    });
  };

  const isDone = Boolean(progressMap[activeUnit.unitKey]?.completed);

  return (
    <>
      <FireworksOverlay burstKey={burstKey} intensity="small" disabled={preferences.reducedMotion} />
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={onExit}>
          ← Themen
        </button>
        <span className="top-bar__title">Verliebte Zahlen</span>
        <span style={{ inlineSize: '44px' }} />
      </header>

      <main className="main-content" style={{ paddingBottom: '32px' }}>
        <div className="chip-row">
          {VERLIEBTE_ZAHLEN_UNITS.map((unit) => {
            const done = Boolean(progressMap[unit.unitKey]?.completed);
            return (
              <button
                key={unit.unitKey}
                type="button"
                className={`chip ${activeUnit.unitKey === unit.unitKey ? 'chip--active' : ''}`}
                onClick={() => {
                  setActiveUnit(unit);
                  setHidePartner(false);
                  setRevealedKeys(new Set());
                }}
              >
                {unit.target === 10 ? 'Bis 10' : 'Zehner bis 100'} {done ? '✓' : ''}
              </button>
            );
          })}
        </div>

        <div className="companion-speech">
          <AnimalCompanion companion={preferences.companion} mood={isDone ? 'happy' : 'idle'} size={54} />
          <p className="companion-speech__bubble">{activeUnit.subtitle}</p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setHidePartner((h) => !h);
            setRevealedKeys(new Set());
          }}
        >
          {hidePartner ? '👀 Partnerzahlen wieder zeigen' : '🙈 Zweite Zahl zum Raten zudecken'}
        </button>

        <div className="learn-list">
          {activeUnit.pairs.map((pair) => {
            const hidden = hidePartner && !revealedKeys.has(pair.a);
            return (
              <button
                key={pair.a}
                type="button"
                className="learn-item"
                onClick={() => toggleReveal(pair.a)}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{pair.a} +</span>
                  <span className={`learn-item__pill ${hidden ? 'learn-item__pill--hidden' : ''}`}>
                    {hidden ? '?' : pair.b}
                  </span>
                  <span>= {pair.target}</span>
                </span>

                {activeUnit.showTenFrame && !hidden && (
                  <span className="ten-frame" aria-hidden="true">
                    {Array.from({ length: 10 }, (_, idx) => (
                      <span
                        key={idx}
                        className={`ten-frame__dot ${idx < pair.a ? 'ten-frame__dot--a' : 'ten-frame__dot--b'}`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className={isDone ? 'btn-secondary' : 'btn-primary'}
          onClick={() => toggleCompleted(activeUnit)}
        >
          {isDone
            ? '✓ Dieser Bereich ist abgehakt'
            : `✓ „${activeUnit.title}“ abhaken`}
        </button>
      </main>
    </>
  );
}

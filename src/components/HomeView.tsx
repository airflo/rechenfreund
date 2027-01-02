import { useState } from 'react';
import { classifyCardOutcome } from '../engine/leitner';
import { LEARN_MODULES, PRACTICE_MODULES } from '../modules/registry';
import {
  ActivePracticeState,
  CompanionId,
  LearningUnitProgress,
  LeitnerCard,
} from '../storage/schema';
import { describeActivePracticeProgress } from '../utils/activePractice';
import { COMPANION_INFO } from '../utils/messages';
import { describeTopicCardBadge } from '../utils/topicBadge';
import { AnimalCompanion } from './AnimalCompanion';
import { ConfirmDialog } from './ConfirmDialog';

interface HomeViewProps {
  companion: CompanionId;
  cards: LeitnerCard[];
  learningProgress: LearningUnitProgress[];
  moduleConfigLabels: Record<string, string>;
  activePractice: ActivePracticeState | null;
  onOpenPractice: (moduleId: string) => void;
  onResumePractice: () => void;
  onDiscardActivePractice: () => void;
  onOpenLearn: (moduleId: string) => void;
}

export function HomeView({
  companion,
  cards,
  learningProgress,
  moduleConfigLabels,
  activePractice,
  onOpenPractice,
  onResumePractice,
  onDiscardActivePractice,
  onOpenLearn,
}: HomeViewProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const info = COMPANION_INFO[companion];
  const resumeSummary = activePractice ? describeActivePracticeProgress(activePractice) : null;

  const getModuleCardStats = (moduleId: string) => {
    let mastered = 0;
    let solvedWithoutHint = 0;
    let solvedWithHint = 0;
    let revealed = 0;
    for (const card of cards) {
      if (card.moduleId !== moduleId) continue;
      if (card.box >= 4) mastered += 1;
      const kind = classifyCardOutcome(card);
      if (kind === 'revealed-solution') {
        revealed += 1;
      } else if (kind === 'solved-with-hint') {
        solvedWithHint += 1;
      } else {
        solvedWithoutHint += 1;
      }
    }
    return { mastered, solvedWithoutHint, solvedWithHint, revealed };
  };

  const getCompletedLearnUnits = (moduleId: string) =>
    learningProgress.filter((u) => u.moduleId === moduleId && u.completed).length;

  return (
    <main className="main-content">
      <section className="home-hero" aria-label="Begrüßung">
        <AnimalCompanion companion={companion} mood="idle" size={72} />
        <div className="home-hero__text">
          <h1>Hallo! Ich bin {info.name}</h1>
          <p>Was möchtest du heute ganz in Ruhe üben oder entdecken?</p>
        </div>
      </section>

      {resumeSummary && (
        <section className="resume-card" aria-labelledby="heading-resume">
          <div className="resume-card__top">
            <span
              className="module-card__icon"
              style={{
                backgroundColor: resumeSummary.accentSoft,
                color: resumeSummary.accentColor,
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              {resumeSummary.moduleSymbol}
            </span>
            <div className="resume-card__info">
              <span className="resume-card__badge">{resumeSummary.badgeLabel}</span>
              <h2 id="heading-resume" className="resume-card__title">
                {resumeSummary.headline}
              </h2>
              <p className="resume-card__meta">{resumeSummary.detail}</p>
            </div>
          </div>

          {resumeSummary.isRound && resumeSummary.totalSteps !== null && (
            <div className="round-dots" aria-hidden="true" style={{ justifyContent: 'flex-start' }}>
              {Array.from({ length: resumeSummary.totalSteps }, (_, idx) => {
                const outcome = resumeSummary.roundOutcomes[idx];
                return (
                  <span
                    key={idx}
                    className={`round-dot ${
                      idx < resumeSummary.completedCount
                        ? outcome === 'revealed-solution'
                          ? 'round-dot--revealed'
                          : 'round-dot--done'
                        : idx === resumeSummary.completedCount
                          ? 'round-dot--current'
                          : ''
                    }`}
                  />
                );
              })}
            </div>
          )}

          <div className="resume-card__actions">
            <button type="button" className="btn-primary" onClick={onResumePractice}>
              Runde fortsetzen
            </button>
            <button
              type="button"
              className="btn-soft-danger"
              onClick={() => setConfirmDiscard(true)}
            >
              {resumeSummary.isRound ? 'Runde beenden' : 'Übung beenden'}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="heading-practice">
        <h2 id="heading-practice" className="section-heading">
          Rechnen üben
        </h2>
        <div className="module-grid">
          {PRACTICE_MODULES.map((mod) => {
            const stats = getModuleCardStats(mod.id);
            const hasActivePractice = activePractice?.moduleId === mod.id;
            const badgeClass =
              stats.mastered > 0 ||
              (stats.solvedWithoutHint > 0 && stats.solvedWithHint === 0 && stats.revealed === 0)
                ? 'module-card__badge--done'
                : stats.solvedWithoutHint === 0 && stats.solvedWithHint === 0 && stats.revealed > 0
                  ? 'module-card__badge--review'
                  : '';
            const badgeText = describeTopicCardBadge({
              solvedWithoutHintCards: stats.solvedWithoutHint,
              solvedWithHintCards: stats.solvedWithHint,
              revealedCards: stats.revealed,
              hasActivePractice,
            });
            return (
              <button
                key={mod.id}
                type="button"
                className="module-card"
                onClick={() => onOpenPractice(mod.id)}
              >
                <span
                  className="module-card__icon"
                  style={{ backgroundColor: mod.accentSoft, color: mod.accentColor }}
                  aria-hidden="true"
                >
                  {mod.symbol}
                </span>
                <span className="module-card__title">{mod.title}</span>
                <span className="module-card__meta">
                  {moduleConfigLabels[mod.id] ?? mod.subtitle}
                </span>
                <span className={`module-card__badge ${badgeClass}`}>{badgeText}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="heading-learn">
        <h2 id="heading-learn" className="section-heading">
          Lernen &amp; Einprägen
        </h2>
        <div className="module-grid">
          {LEARN_MODULES.map((mod) => {
            const done = getCompletedLearnUnits(mod.id);
            const allDone = done >= mod.totalUnits;
            return (
              <button
                key={mod.id}
                type="button"
                className="module-card"
                onClick={() => onOpenLearn(mod.id)}
              >
                <span
                  className="module-card__icon"
                  style={{ backgroundColor: mod.accentSoft, color: mod.accentColor }}
                  aria-hidden="true"
                >
                  {mod.symbol}
                </span>
                <span className="module-card__title">{mod.title}</span>
                <span className="module-card__meta">{mod.subtitle}</span>
                <span className={`module-card__badge ${done > 0 ? 'module-card__badge--done' : ''}`}>
                  {allDone ? 'Alles abgehakt ✓' : `${done} von ${mod.totalUnits} abgehakt`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={confirmDiscard}
        title={resumeSummary?.isRound ? 'Pausierte Runde beenden?' : 'Pausierte Übung beenden?'}
        description="Die pausierte Stelle wird verworfen, damit du jederzeit frisch starten kannst. Alle bereits gelösten Aufgaben bleiben in deinem Zettelkasten gespeichert."
        confirmLabel={resumeSummary?.isRound ? 'Runde beenden' : 'Übung beenden'}
        onConfirm={onDiscardActivePractice}
        onClose={() => setConfirmDiscard(false)}
      />
    </main>
  );
}

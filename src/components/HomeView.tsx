import { LEARN_MODULES, PRACTICE_MODULES } from '../modules/registry';
import { CompanionId, LearningUnitProgress, LeitnerCard } from '../storage/schema';
import { COMPANION_INFO } from '../utils/messages';
import { AnimalCompanion } from './AnimalCompanion';

interface HomeViewProps {
  companion: CompanionId;
  cards: LeitnerCard[];
  learningProgress: LearningUnitProgress[];
  moduleConfigLabels: Record<string, string>;
  onOpenPractice: (moduleId: string) => void;
  onOpenLearn: (moduleId: string) => void;
}

export function HomeView({
  companion,
  cards,
  learningProgress,
  moduleConfigLabels,
  onOpenPractice,
  onOpenLearn,
}: HomeViewProps) {
  const info = COMPANION_INFO[companion];

  const getMasteredCount = (moduleId: string) =>
    cards.filter((c) => c.moduleId === moduleId && c.box >= 4).length;

  const getTotalCards = (moduleId: string) =>
    cards.filter((c) => c.moduleId === moduleId).length;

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

      <section aria-labelledby="heading-practice">
        <h2 id="heading-practice" className="section-heading">
          Rechnen üben
        </h2>
        <div className="module-grid">
          {PRACTICE_MODULES.map((mod) => {
            const total = getTotalCards(mod.id);
            const mastered = getMasteredCount(mod.id);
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
                <span className={`module-card__badge ${mastered > 0 ? 'module-card__badge--done' : ''}`}>
                  {total === 0
                    ? 'Neu starten'
                    : mastered > 0
                      ? `${mastered} schon sicher`
                      : `${total} im Zettelkasten`}
                </span>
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
    </main>
  );
}

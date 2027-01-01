import { useMemo, useState } from 'react';
import { computePatternInsights, summarizeBoxesByModule } from '../engine/analytics';
import { getModuleTitle } from '../modules/registry';
import { deleteTrainingSession } from '../storage/repository';
import { AttemptRecord, LearningUnitProgress, LeitnerCard, TrainingSession } from '../storage/schema';
import { ConfirmDialog } from './ConfirmDialog';

interface AnalyticsViewProps {
  cards: LeitnerCard[];
  sessions: TrainingSession[];
  attempts: AttemptRecord[];
  learningProgress: LearningUnitProgress[];
  onPracticePattern: (moduleId: string, configOverride: Record<string, unknown>) => void;
  onDataChanged: () => void;
}

const BOX_LABELS = ['Neu / Üben', 'Wächst', 'Gut', 'Sicher', 'Profi'];

export function AnalyticsView({
  cards,
  sessions,
  attempts,
  learningProgress,
  onPracticePattern,
  onDataChanged,
}: AnalyticsViewProps) {
  const [sessionToDelete, setSessionToDelete] = useState<TrainingSession | null>(null);

  const insights = useMemo(() => computePatternInsights(attempts, 3), [attempts]);
  const boxSummaries = useMemo(() => summarizeBoxesByModule(cards), [cards]);

  const totalSolved = attempts.length;
  const completedLearnUnits = learningProgress.filter((u) => u.completed).length;

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));

  return (
    <main className="main-content">
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 900 }}>Lernblick</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          Hier siehst du ganz entspannt, welche Aufgaben schon sicher klappen und wo dein Zettelkasten
          noch beim Festigen hilft.
        </p>
        <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
          <div className="box-bar" style={{ flex: 1 }}>
            <span className="box-bar__count">{totalSolved}</span>
            <span>{totalSolved === 1 ? 'Aufgabe gelöst' : 'Aufgaben gelöst'}</span>
          </div>
          <div className="box-bar" style={{ flex: 1 }}>
            <span className="box-bar__count">{sessions.length}</span>
            <span>{sessions.length === 1 ? 'Übungsrunde' : 'Übungsrunden'}</span>
          </div>
          <div className="box-bar" style={{ flex: 1 }}>
            <span className="box-bar__count">{completedLearnUnits}</span>
            <span>Lern-Häkchen</span>
          </div>
        </div>
      </div>

      {/* Pattern insights: strengths & gentle recommendations */}
      <section aria-labelledby="heading-patterns">
        <h2 id="heading-patterns" className="section-heading">
          Erkannte Muster
        </h2>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {insights.strengths.length === 0 &&
          insights.practiceNext.length === 0 &&
          insights.growing.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Sobald du ein paar Aufgaben (ab 3 Aufgaben pro Bereich) gerechnet hast, zeigt dir der
              Lernblick hier automatisch deine Stärken und hilfreiche Übungsfelder an.
            </p>
          ) : (
            <>
              {insights.strengths.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--accent-green-dark)', marginBottom: '8px' }}>
                    Das klappt schon richtig sicher
                  </h3>
                  <div className="insight-list">
                    {insights.strengths.map((item) => (
                      <div key={item.id} className="insight-item insight-item--strong">
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{item.label}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {Math.round(item.firstTryRate * 100)} % direkt beim 1. Versuch ({item.attemptCount} Aufgaben)
                          </div>
                        </div>
                        <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>🌟</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {insights.practiceNext.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#8f5d14', marginBottom: '8px' }}>
                    Hier lohnt sich noch etwas Übung
                  </h3>
                  <div className="insight-list">
                    {insights.practiceNext.map((item) => (
                      <div key={item.id} className="insight-item insight-item--practice">
                        <div style={{ minInlineSize: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{item.label}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {item.attemptCount} Aufgaben geübt · Zettelkasten wiederholt diese sanft
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.84rem', flexShrink: 0 }}
                          onClick={() => onPracticePattern(item.moduleId, item.suggestedConfig)}
                        >
                          Üben →
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {insights.growing.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    Auf einem guten Weg
                  </h3>
                  <div className="insight-list">
                    {insights.growing.map((item) => (
                      <div key={item.id} className="insight-item">
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{item.label}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {Math.round(item.firstTryRate * 100)} % beim 1. Versuch ({item.attemptCount} Aufgaben)
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Zettelkasten distribution */}
      {boxSummaries.length > 0 && (
        <section aria-labelledby="heading-boxes">
          <h2 id="heading-boxes" className="section-heading">
            Dein Zettelkasten (Fächer 1 bis 5)
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {boxSummaries.map((summary) => (
              <div key={summary.moduleId} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '1rem' }}>{summary.title}</strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {summary.totalCards} {summary.totalCards === 1 ? 'Karte' : 'Karten'}
                  </span>
                </div>
                <div className="box-bars">
                  {summary.boxes.map((count, idx) => (
                    <div
                      key={idx}
                      className="box-bar"
                      style={
                        idx >= 3 && count > 0
                          ? { backgroundColor: 'var(--accent-green-soft)' }
                          : idx === 0 && count > 0
                            ? { backgroundColor: 'var(--accent-amber-soft)' }
                            : undefined
                      }
                    >
                      <span className="box-bar__count">{count}</span>
                      <span>Fach {idx + 1}</span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {BOX_LABELS[idx]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Training sessions history with per-session delete */}
      <section aria-labelledby="heading-sessions">
        <h2 id="heading-sessions" className="section-heading">
          Trainingseinheiten
        </h2>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {sessions.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Noch keine abgeschlossenen oder gestarteten Trainingseinheiten vorhanden.
            </p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className="insight-item"
                style={{ alignItems: 'flex-start' }}
              >
                <div style={{ minInlineSize: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                    {getModuleTitle(session.moduleId)}
                  </div>
                  <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    {session.configLabel}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {formatDate(session.startedAt)} · {session.solvedCount}{' '}
                    {session.solvedCount === 1 ? 'Aufgabe' : 'Aufgaben'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-soft-danger"
                  style={{ padding: '6px 10px', fontSize: '0.82rem', flexShrink: 0 }}
                  onClick={() => setSessionToDelete(session)}
                  aria-label={`Trainingseinheit ${getModuleTitle(session.moduleId)} vom ${formatDate(session.startedAt)} löschen`}
                >
                  Löschen
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmDialog
        open={sessionToDelete !== null}
        title="Trainingseinheit löschen?"
        description={
          sessionToDelete
            ? `Möchtest du die Einheit „${getModuleTitle(sessionToDelete.moduleId)}“ (${sessionToDelete.solvedCount} Aufgaben) wirklich entfernen? Andere Einheiten und Einstellungen bleiben erhalten.`
            : ''
        }
        confirmLabel="Einheit löschen"
        onConfirm={() => {
          if (sessionToDelete) {
            void deleteTrainingSession(sessionToDelete.id).then(() => onDataChanged());
          }
        }}
        onClose={() => setSessionToDelete(null)}
      />
    </main>
  );
}

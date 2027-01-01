import { useState } from 'react';
import { AppPreferences, CompanionId } from '../storage/schema';
import { COMPANION_INFO } from '../utils/messages';
import { playCelebrationSound, playCorrectSound } from '../utils/sound';
import { useScrollToTop } from '../utils/useScrollToTop';
import { AnimalCompanion } from './AnimalCompanion';

interface OnboardingViewProps {
  preferences: AppPreferences;
  onSelectCompanion: (companion: CompanionId) => void;
  onFinish: () => void;
}

const COMPANION_IDS: CompanionId[] = ['fox', 'owl', 'hedgehog', 'panda', 'otter'];
const TOTAL_STEPS = 3;

export function OnboardingView({
  preferences,
  onSelectCompanion,
  onFinish,
}: OnboardingViewProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [justPicked, setJustPicked] = useState<CompanionId | null>(null);

  useScrollToTop(step);

  const selectedInfo = COMPANION_INFO[preferences.companion];

  const handlePickCompanion = (id: CompanionId) => {
    onSelectCompanion(id);
    setJustPicked(id);
    playCorrectSound(preferences.soundEnabled);
  };

  const handleComplete = () => {
    playCelebrationSound(preferences.soundEnabled);
    onFinish();
  };

  return (
    <div className="onboarding-shell">
      <header className="onboarding-header">
        <div className="onboarding-dots" role="list" aria-label="Einführungsschritte">
          {[0, 1, 2].map((idx) => (
            <span
              key={idx}
              role="listitem"
              aria-current={step === idx ? 'step' : undefined}
              className={`onboarding-dot ${
                step === idx ? 'onboarding-dot--active' : idx < step ? 'onboarding-dot--done' : ''
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          className="onboarding-skip"
          onClick={onFinish}
        >
          Überspringen
        </button>
      </header>

      <main className="onboarding-body">
        {step === 0 && (
          <section className="onboarding-card" aria-labelledby="onboarding-welcome-title">
            <div className="onboarding-hero-circle">
              <AnimalCompanion companion={preferences.companion} mood="happy" size={112} />
            </div>

            <h1 id="onboarding-welcome-title" className="onboarding-title">
              Willkommen beim Rechenfreund!
            </h1>
            <p className="onboarding-lead">
              Schön, dass du da bist! Hier übst du Mathe ganz in deinem eigenen Tempo.
            </p>

            <ul className="onboarding-promises">
              <li>
                <span className="onboarding-promise-icon" aria-hidden="true">🌿</span>
                <span>Kein Zeitdruck – hier tickt niemals eine Uhr.</span>
              </li>
              <li>
                <span className="onboarding-promise-icon" aria-hidden="true">💡</span>
                <span>Kleine Tipps und ruhige Hilfe, wenn etwas knifflig ist.</span>
              </li>
              <li>
                <span className="onboarding-promise-icon" aria-hidden="true">✨</span>
                <span>Freundliche Tier-Begleiter und sanftes Feuerwerk.</span>
              </li>
            </ul>
          </section>
        )}

        {step === 1 && (
          <section className="onboarding-card" aria-labelledby="onboarding-avatar-title">
            <h1 id="onboarding-avatar-title" className="onboarding-title">
              Wer soll dich begleiten?
            </h1>
            <p className="onboarding-lead">
              Wähle deinen Rechenfreund aus. Du kannst ihn später jederzeit wechseln.
            </p>

            <div className="avatar-list" role="radiogroup" aria-label="Rechenfreund-Avatar wählen">
              {COMPANION_IDS.map((id) => {
                const info = COMPANION_INFO[id];
                const active = preferences.companion === id;
                const mood = active && justPicked === id ? 'happy' : 'idle';
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`avatar-option ${active ? 'avatar-option--active' : ''}`}
                    onClick={() => handlePickCompanion(id)}
                  >
                    <AnimalCompanion companion={id} mood={mood} size={56} />
                    <span className="avatar-option__text">
                      <span className="avatar-option__name">
                        {info.name}{' '}
                        <span className="avatar-option__species">· {info.species}</span>
                      </span>
                      <span className="avatar-option__tagline">{info.tagline}</span>
                    </span>
                    <span className="avatar-option__check" aria-hidden="true">
                      {active ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="onboarding-card" aria-labelledby="onboarding-intro-title">
            <div className="companion-speech companion-speech--happy" style={{ inlineSize: '100%' }}>
              <AnimalCompanion companion={preferences.companion} mood="happy" size={56} />
              <p className="companion-speech__bubble">
                Hallo! Ich bin {selectedInfo.name}. Schau kurz, was wir hier zusammen machen können:
              </p>
            </div>

            <h1 id="onboarding-intro-title" className="sr-only">
              Was du im Rechenfreund machen kannst
            </h1>

            <div className="intro-feature-list">
              <div className="intro-feature">
                <span
                  className="intro-feature__icon"
                  style={{ backgroundColor: 'var(--accent-green-soft)', color: 'var(--accent-green)' }}
                  aria-hidden="true"
                >
                  +−
                </span>
                <div>
                  <h2 className="intro-feature__title">Rechnen üben</h2>
                  <p className="intro-feature__desc">
                    Plus, Minus, Mal und Geteilt in deinem Wunschbereich – mit eigener Rechentastatur.
                  </p>
                </div>
              </div>

              <div className="intro-feature">
                <span
                  className="intro-feature__icon"
                  style={{ backgroundColor: '#E3F3F6', color: '#3B8A9C' }}
                  aria-hidden="true"
                >
                  1×1
                </span>
                <div>
                  <h2 className="intro-feature__title">Lernen &amp; Abhaken</h2>
                  <p className="intro-feature__desc">
                    Einmaleins-Reihen und verliebte Zahlen in Ruhe anschauen, zudecken und abhaken.
                  </p>
                </div>
              </div>

              <div className="intro-feature">
                <span
                  className="intro-feature__icon"
                  style={{ backgroundColor: 'var(--accent-amber-soft)', color: 'var(--accent-amber)' }}
                  aria-hidden="true"
                >
                  🌱
                </span>
                <div>
                  <h2 className="intro-feature__title">Zettelkasten &amp; Lernblick</h2>
                  <p className="intro-feature__desc">
                    Knifflige Aufgaben kommen sanft wieder – und du siehst, was schon sicher klappt.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="onboarding-footer">
        {step > 0 && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setStep((s) => Math.max(0, s - 1) as 0 | 1 | 2)}
          >
            ← Zurück
          </button>
        )}

        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1) as 0 | 1 | 2)}
          >
            {step === 0 ? 'Rechenfreund aussuchen →' : `Weiter mit ${selectedInfo.name} →`}
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={handleComplete}
          >
            Los geht’s mit {selectedInfo.name}!
          </button>
        )}
      </footer>
    </div>
  );
}

import { CompanionId } from '../storage/schema';
import { AnimalCompanion } from './AnimalCompanion';

interface ZettelkastenInfoViewProps {
  companion: CompanionId;
  onBack: () => void;
}

const BOX_EXPLANATIONS: {
  box: number;
  label: string;
  interval: string;
  description: string;
  tone: 'amber' | 'neutral' | 'green';
}[] = [
  {
    box: 1,
    label: 'Neu / Üben',
    interval: 'nach ca. 2 Minuten',
    description:
      'Aufgaben, die noch geübt werden oder deren Lösung angeschaut wurde, kommen bald sanft wieder.',
    tone: 'amber',
  },
  {
    box: 2,
    label: 'Wächst',
    interval: 'nach ca. 4 Stunden',
    description: 'Erste sichere Schritte – wird später am Tag noch einmal aufgefrischt.',
    tone: 'neutral',
  },
  {
    box: 3,
    label: 'Gut',
    interval: 'nach ca. 2 Tagen',
    description: 'Klappt schon gut und wird nach ein paar Tagen kurz gefestigt.',
    tone: 'neutral',
  },
  {
    box: 4,
    label: 'Sicher',
    interval: 'nach ca. 6 Tagen',
    description: 'Sitzt sicher im Kopf und braucht nur noch seltene Wiederholungen.',
    tone: 'green',
  },
  {
    box: 5,
    label: 'Profi',
    interval: 'nach ca. 18 Tagen',
    description: 'Langfristig gefestigt – wird nur noch ab und zu aufgefrischt.',
    tone: 'green',
  },
];

export function ZettelkastenInfoView({ companion, onBack }: ZettelkastenInfoViewProps) {
  return (
    <>
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={onBack}>
          ← Zurück
        </button>
        <span className="top-bar__title">Zettelkasten</span>
        <span style={{ inlineSize: '44px' }} />
      </header>

      <main className="main-content" style={{ paddingBottom: '32px' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <AnimalCompanion companion={companion} mood="idle" size={56} />
            <h1 style={{ fontSize: '1.3rem', fontWeight: 900 }}>
              So funktioniert der Zettelkasten
            </h1>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
            Der Zettelkasten merkt sich geübte Aufgaben in 5 Fächern und bringt knifflige Rechnungen
            genau dann sanft wieder, wenn es Zeit zum Wiederholen ist – ganz ohne Zeitdruck.
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
            Aufgaben, die dein Kind sicher selbst löst, wandern weiter nach oben und kommen seltener
            vor. Beim Üben mischt Rechenfreund fällige Zettelkasten-Aufgaben behutsam mit neuen
            Aufgaben.
          </p>
        </div>

        <section aria-labelledby="heading-zk-outcomes">
          <h2 id="heading-zk-outcomes" className="section-heading">
            „Selbst gelöst“, „Mit Tipp gelöst“ und „Lösung angesehen“
          </h2>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="info-outcome-item info-outcome-item--solved">
              <strong className="info-outcome-item__title">✓ Selbst gelöst</strong>
              <p className="info-outcome-item__text">
                Die Aufgabe wurde ohne Tipp eigenständig richtig gerechnet. Klappt sie beim 1.
                Versuch flüssig, rückt sie ein Fach weiter nach oben.
              </p>
            </div>

            <div className="info-outcome-item info-outcome-item--hint">
              <strong className="info-outcome-item__title">💡 Mit Tipp gelöst</strong>
              <p className="info-outcome-item__text">
                Die Aufgabe wurde mit Hilfe eines kleinen Tipps richtig gelöst. Sie wird im
                Lernblick getrennt von „selbst gelöst“ gezählt und bleibt ganz ohne Druck in Fach 1
                oder Fach 2 zum Festigen.
              </p>
            </div>

            <div className="info-outcome-item info-outcome-item--revealed">
              <strong className="info-outcome-item__title">👀 Lösung angesehen</strong>
              <p className="info-outcome-item__text">
                Die Lösung wurde angeschaut, aber noch nicht selbst gerechnet. Solche Aufgaben
                zählen im Lernblick <strong>nicht</strong> als „selbst gelöst“, sondern bleiben in{' '}
                <strong>Fach 1</strong> vorgemerkt, damit dein Kind sie bald noch einmal selbst
                probieren kann.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="heading-zk-boxes">
          <h2 id="heading-zk-boxes" className="section-heading">
            Die 5 Fächer &amp; Wiederholungsabstände
          </h2>
          <div className="card info-box-list">
            {BOX_EXPLANATIONS.map((item) => (
              <div
                key={item.box}
                className={`info-box-row ${
                  item.tone === 'amber'
                    ? 'info-box-row--amber'
                    : item.tone === 'green'
                      ? 'info-box-row--green'
                      : ''
                }`}
              >
                <div className="info-box-row__head">
                  <span className="info-box-row__badge">
                    Fach {item.box} · {item.label}
                  </span>
                  <span className="info-box-row__interval">{item.interval}</span>
                </div>
                <p className="info-box-row__desc">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

import { useState } from 'react';
import { ALL_MODULES } from '../modules/registry';
import { AppUpdateState } from '../pwa/useAppUpdate';
import { clearAllData, resetModuleData } from '../storage/repository';
import { AppPreferences, CompanionId } from '../storage/schema';
import {
  describeFeedbackAdvanceMode,
  FEEDBACK_ADVANCE_OPTIONS,
} from '../utils/feedbackTiming';
import { COMPANION_INFO } from '../utils/messages';
import {
  describeMotionPreference,
  getNormalizedMotionPreference,
  MOTION_PREFERENCE_OPTIONS,
} from '../utils/motionPreference';
import { AnimalCompanion } from './AnimalCompanion';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  preferences: AppPreferences;
  systemReducedMotion: boolean;
  appUpdate: AppUpdateState;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onReplayOnboarding: () => void;
  onDataChanged: () => void;
}

const COMPANION_IDS: CompanionId[] = ['fox', 'owl', 'hedgehog', 'panda', 'otter'];

export function SettingsView({
  preferences,
  systemReducedMotion,
  appUpdate,
  onUpdatePreferences,
  onReplayOnboarding,
  onDataChanged,
}: SettingsViewProps) {
  const [moduleToReset, setModuleToReset] = useState<{ id: string; title: string } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const activeMotionMode = getNormalizedMotionPreference(preferences);

  const formattedBuildDate = appUpdate.buildTime
    ? new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(appUpdate.buildTime))
    : '';

  const updateStatusMessage = () => {
    switch (appUpdate.checkStatus) {
      case 'checking':
        return 'Suche nach einer neuen Version…';
      case 'available':
        return 'Neue Version gefunden! Tippe unten auf „Jetzt aktualisieren“.';
      case 'up-to-date':
        return `Du nutzt bereits die neueste Version (v${appUpdate.version}).`;
      case 'offline':
        return 'Du bist gerade offline – sobald wieder Internet da ist, kannst du nach Updates suchen.';
      case 'unsupported':
        return 'Automatische Offline-Updates werden in diesem Browser nicht unterstützt.';
      default:
        return appUpdate.offlineReady
          ? 'Bereit für den Offline-Betrieb auf diesem Gerät.'
          : 'Alle Übungen und Daten werden direkt auf diesem Gerät gespeichert.';
    }
  };

  return (
    <main className="main-content">
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 900 }}>Einstellungen</h1>

        <div className="option-group">
          <span className="option-group__label">Dein Rechen-Begleiter</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
            {COMPANION_IDS.map((id) => {
              const active = preferences.companion === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`chip ${active ? 'chip--active' : ''}`}
                  style={{
                    padding: '8px 4px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  onClick={() => onUpdatePreferences({ companion: id })}
                  aria-label={`${COMPANION_INFO[id].species} ${COMPANION_INFO[id].name} wählen`}
                >
                  <AnimalCompanion companion={id} mood={active ? 'happy' : 'idle'} size={42} />
                  <span style={{ fontSize: '0.74rem' }}>{COMPANION_INFO[id].name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="option-group">
          <span className="option-group__label">Klänge</span>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${preferences.soundEnabled ? 'chip--active' : ''}`}
              aria-pressed={preferences.soundEnabled}
              onClick={() => onUpdatePreferences({ soundEnabled: !preferences.soundEnabled })}
            >
              {preferences.soundEnabled ? '🔊 Klänge an' : '🔇 Klänge aus'}
            </button>
          </div>
        </div>

        <div className="option-group">
          <span className="option-group__label">Animationen &amp; Bewegung</span>
          <div className="chip-row" role="group" aria-label="Animationen & Bewegung">
            {MOTION_PREFERENCE_OPTIONS.map((opt) => {
              const active = activeMotionMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${active ? 'chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() =>
                    onUpdatePreferences({
                      motionPreference: opt.value,
                      reducedMotion: opt.value === 'reduced',
                    })
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="option-group__hint">
            {describeMotionPreference(activeMotionMode, systemReducedMotion)}
          </p>
        </div>

        <div className="option-group">
          <span className="option-group__label">Rückmeldung nach richtiger Antwort</span>
          <div className="chip-row" role="group" aria-label="Rückmeldung nach richtiger Antwort">
            {FEEDBACK_ADVANCE_OPTIONS.map((opt) => {
              const active = preferences.feedbackAdvanceMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${active ? 'chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onUpdatePreferences({ feedbackAdvanceMode: opt.value })}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="option-group__hint">
            {describeFeedbackAdvanceMode(preferences.feedbackAdvanceMode)}
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          style={{ inlineSize: '100%' }}
          onClick={onReplayOnboarding}
        >
          👋 Begrüßung &amp; Intro noch mal ansehen
        </button>
      </div>

      {/* PWA App Updates section */}
      <section aria-labelledby="heading-updates">
        <h2 id="heading-updates" className="section-heading">
          App &amp; Updates
        </h2>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div>
              <div style={{ fontWeight: 800 }}>Version {appUpdate.version}</div>
              {formattedBuildDate && (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Stand: {formattedBuildDate} · {appUpdate.isOnline ? 'Online' : 'Offline-Modus'}
                </div>
              )}
            </div>
            <span
              className={`module-card__badge ${appUpdate.isOnline ? 'module-card__badge--done' : ''}`}
            >
              {appUpdate.isOnline ? 'Verbunden' : 'Offline'}
            </span>
          </div>

          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {updateStatusMessage()}
          </p>

          {appUpdate.needRefresh ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => void appUpdate.applyUpdate()}
            >
              🔄 Neue Version jetzt installieren
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              disabled={appUpdate.checkStatus === 'checking'}
              onClick={() => void appUpdate.checkForUpdates()}
            >
              {appUpdate.checkStatus === 'checking'
                ? 'Prüfe auf Updates…'
                : '🔍 Nach Updates suchen'}
            </button>
          )}
        </div>
      </section>

      {/* Selective and full reset controls */}
      <section aria-labelledby="heading-reset">
        <h2 id="heading-reset" className="section-heading">
          Daten verwalten &amp; neu anfangen
        </h2>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Du kannst einzelne Bereiche zurücksetzen (deine gewählten Einstellungen bleiben dabei
            erhalten) oder komplett von vorne starten.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {ALL_MODULES.map((mod) => (
              <div key={mod.id} className="insight-item">
                <span style={{ fontWeight: 800, fontSize: '0.92rem' }}>{mod.title}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                  onClick={() => setModuleToReset({ id: mod.id, title: mod.title })}
                >
                  Zurücksetzen
                </button>
              </div>
            ))}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-soft)', margin: '4px 0' }} />

          <button
            type="button"
            className="btn-soft-danger"
            style={{ inlineSize: '100%', padding: '12px' }}
            onClick={() => setConfirmClearAll(true)}
          >
            Alle Daten löschen &amp; komplett neu anfangen
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={moduleToReset !== null}
        title={moduleToReset ? `„${moduleToReset.title}“ zurücksetzen?` : ''}
        description={
          moduleToReset
            ? `Alle Zettelkasten-Aufgaben, Runden und Häkchen für „${moduleToReset.title}“ werden gelöscht. Alle anderen Mathebereiche bleiben unverändert.`
            : ''
        }
        confirmLabel="Bereich zurücksetzen"
        onConfirm={() => {
          if (moduleToReset) {
            void resetModuleData(moduleToReset.id, false).then(() => onDataChanged());
          }
        }}
        onClose={() => setModuleToReset(null)}
      />

      <ConfirmDialog
        open={confirmClearAll}
        title="Alle Daten löschen?"
        description="Möchtest du wirklich alle Trainingseinheiten, den gesamten Zettelkasten, alle Lern-Häkchen und Bereichs-Einstellungen löschen, um ganz frisch anzufangen?"
        confirmLabel="Ja, alles löschen"
        onConfirm={() => {
          void clearAllData(true).then(() => onDataChanged());
        }}
        onClose={() => setConfirmClearAll(false)}
      />
    </main>
  );
}

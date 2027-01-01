interface UpdateBannerProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({ visible, onUpdate, onDismiss }: UpdateBannerProps) {
  if (!visible) return null;

  return (
    <div className="update-banner" role="status" aria-live="polite">
      <p className="update-banner__text">
        Eine neue Version von Rechenfreund ist bereit! Alle deine Übungsdaten und Einstellungen
        bleiben erhalten.
      </p>
      <div className="update-banner__actions">
        <button
          type="button"
          className="btn-primary"
          style={{ padding: '9px 14px', fontSize: '0.92rem' }}
          onClick={onUpdate}
        >
          Jetzt aktualisieren
        </button>
        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '9px 14px', fontSize: '0.92rem' }}
          onClick={onDismiss}
        >
          Später
        </button>
      </div>
    </div>
  );
}

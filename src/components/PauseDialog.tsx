import { useEffect, useId, useRef } from 'react';
import { CompanionId } from '../storage/schema';
import { formatCount } from '../utils/pluralize';
import { AnimalCompanion } from './AnimalCompanion';

interface PauseDialogProps {
  open: boolean;
  companion: CompanionId;
  moduleTitle: string;
  mode: 'round' | 'free';
  solvedCount: number;
  completedCount?: number;
  revealedCount?: number;
  roundSize?: number;
  onContinue: () => void;
  onPause: () => void;
  onEnd: () => void;
}

/**
 * Native modal <dialog> shown when tapping "Pause" during an active practice round.
 * Uses declarative closedby="any" light-dismiss plus a Safari pointerdown/pointerup fallback.
 */
export function PauseDialog({
  open,
  companion,
  moduleTitle,
  mode,
  solvedCount,
  completedCount,
  revealedCount = 0,
  roundSize = 10,
  onContinue,
  onPause,
  onEnd,
}: PauseDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closingProgrammaticallyRef = useRef(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!open && dialog.open) {
      closingProgrammaticallyRef.current = true;
      dialog.close('');
    }
  }, [open]);

  // Fallback for browsers without native closedby="any" support (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = outside(event);
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && outside(event)) {
        dialog.close('');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (closingProgrammaticallyRef.current) {
      closingProgrammaticallyRef.current = false;
      if (dialog) dialog.returnValue = '';
      return;
    }

    const choice = dialog?.returnValue ?? '';
    if (dialog) {
      dialog.returnValue = '';
    }

    if (choice === 'pause') {
      onPause();
    } else if (choice === 'end') {
      onEnd();
    } else {
      onContinue();
    }
  };

  const progressSteps = completedCount ?? solvedCount;
  const currentStep = Math.min(progressSteps + 1, roundSize);
  const progressText =
    mode === 'round'
      ? `Du bist gerade bei Aufgabe ${currentStep} von ${roundSize} (${moduleTitle}). Möchtest du die Runde für später pausieren oder jetzt beenden?`
      : solvedCount > 0 && revealedCount > 0
        ? `Du hast bisher ${formatCount(solvedCount, 'Aufgabe', 'Aufgaben')} gelöst und ${formatCount(revealedCount, 'Lösung', 'Lösungen')} angesehen (${moduleTitle}). Möchtest du für später pausieren oder die Übung beenden?`
        : solvedCount > 0
          ? `Du hast bisher ${formatCount(solvedCount, 'Aufgabe', 'Aufgaben')} selbst gelöst (${moduleTitle}). Möchtest du für später pausieren oder die Übung beenden?`
          : revealedCount > 0
            ? `Du hast dir bisher ${formatCount(revealedCount, 'Lösung', 'Lösungen')} angeschaut (${moduleTitle}). Möchtest du für später pausieren oder die Übung beenden?`
            : `Du übst gerade ${moduleTitle}. Möchtest du für später pausieren oder die Übung beenden?`;

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog pause-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
    >
      <div className="pause-dialog__header">
        <AnimalCompanion companion={companion} mood="idle" size={56} />
        <h2 id={titleId} style={{ fontSize: '1.25rem', fontWeight: 900 }}>
          Kurze Pause?
        </h2>
      </div>

      <p id={descId} className="pause-dialog__desc">
        {progressText}
      </p>

      <p className="pause-dialog__note">
        Alle bereits gelösten Aufgaben bleiben in deinem Zettelkasten gespeichert.
      </p>

      <form method="dialog" className="pause-dialog__actions">
        <button type="submit" value="continue" className="btn-primary" autoFocus>
          Weiterrechnen
        </button>
        <button type="submit" value="pause" className="btn-secondary">
          Pausieren &amp; später weitermachen
        </button>
        <button type="submit" value="end" className="btn-soft-danger">
          {mode === 'round' ? 'Runde beenden' : 'Übung beenden'}
        </button>
      </form>
    </dialog>
  );
}

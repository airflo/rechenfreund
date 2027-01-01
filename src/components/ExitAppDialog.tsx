import { useEffect, useId, useRef } from 'react';
import { CompanionId } from '../storage/schema';
import { AnimalCompanion } from './AnimalCompanion';

interface ExitAppDialogProps {
  open: boolean;
  companion: CompanionId;
  closeBlocked: boolean;
  onStay: () => void;
  onConfirmExit: () => void;
}

/**
 * Native modal <dialog> shown when pressing Back from the main menu.
 * Follows accessible modal dialog conventions: showModal(), <form method="dialog">,
 * safe default autoFocus, returnValue reset, and Safari pointer fallback for light dismiss.
 */
export function ExitAppDialog({
  open,
  companion,
  closeBlocked,
  onStay,
  onConfirmExit,
}: ExitAppDialogProps) {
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

    if (choice === 'exit') {
      onConfirmExit();
    } else {
      onStay();
    }
  };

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
        <h1 id={titleId} style={{ fontSize: '1.25rem', fontWeight: 900 }}>
          {closeBlocked ? 'Tab schließen' : 'Rechenfreund schließen?'}
        </h1>
      </div>

      <p id={descId} className="pause-dialog__desc">
        {closeBlocked
          ? 'Dein Browser erlaubt das automatische Schließen dieses Tabs nicht. Du kannst den Tab einfach oben schließen oder noch weiter üben.'
          : 'Möchtest du Rechenfreund wirklich schließen? Dein gesamter Lernfortschritt bleibt natürlich gespeichert.'}
      </p>

      <form method="dialog" className="confirm-dialog__actions">
        {closeBlocked ? (
          <button type="submit" value="stay" className="btn-primary" autoFocus>
            Weiter üben
          </button>
        ) : (
          <>
            <button type="submit" value="stay" className="btn-primary" autoFocus>
              Nein, bleiben
            </button>
            <button type="submit" value="exit" className="btn-soft-danger">
              Ja, schließen
            </button>
          </>
        )}
      </form>
    </dialog>
  );
}

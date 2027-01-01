import { useEffect } from 'react';

interface MathKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  disabled?: boolean;
  submitDisabled?: boolean;
  submitLabel?: string;
  showRemainderToggle?: boolean;
  editingRemainder?: boolean;
  onToggleRemainder?: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function MathKeypad({
  onDigit,
  onBackspace,
  onSubmit,
  disabled = false,
  submitDisabled = false,
  submitLabel = 'Prüfen',
  showRemainderToggle = false,
  editingRemainder = false,
  onToggleRemainder,
}: MathKeypadProps) {
  // Also support hardware keyboards seamlessly on laptops and tablet keyboards
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('dialog')) return;

      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        onDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        onBackspace();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (!submitDisabled) {
          onSubmit();
        }
      } else if (
        showRemainderToggle &&
        onToggleRemainder &&
        (event.key === 'Tab' || event.key.toLowerCase() === 'r')
      ) {
        event.preventDefault();
        onToggleRemainder();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, onDigit, onBackspace, onSubmit, submitDisabled, showRemainderToggle, onToggleRemainder]);

  return (
    <div className="keypad" role="group" aria-label="Rechentastatur">
      {showRemainderToggle && onToggleRemainder && (
        <button
          type="button"
          className={`keypad__key keypad__key--rest ${editingRemainder ? 'keypad__key--rest-active' : ''}`}
          onClick={onToggleRemainder}
        >
          {editingRemainder ? '← Zurück zum Ergebnis' : 'Rest eingeben (optional) →'}
        </button>
      )}
      <div className="keypad__grid">
        {DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="keypad__key"
            onClick={() => onDigit(digit)}
            aria-label={`Ziffer ${digit}`}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          className="keypad__key keypad__key--action"
          onClick={onBackspace}
          aria-label="Letzte Ziffer löschen"
        >
          ⌫
        </button>

        <button
          type="button"
          className="keypad__key"
          onClick={() => onDigit('0')}
          aria-label="Ziffer 0"
        >
          0
        </button>

        <button
          type="button"
          className="keypad__key keypad__key--submit"
          onClick={onSubmit}
          disabled={submitDisabled}
          aria-label={submitLabel}
        >
          ✓ {submitLabel}
        </button>
      </div>
    </div>
  );
}

import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Sheet.module.css';

interface Props {
  label: string;
  /** Without it the sheet stays until the game moves on. */
  onClose?: () => void;
  /** Gets its own room next to the sheet, on the veil. */
  beside?: ReactNode;
  children: ReactNode;
}

export function Sheet({ label, onClose, beside, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Otherwise Chromium focuses the sheet itself when it scrolls, and its button stays out of sight.
    element?.querySelector<HTMLElement>('button:enabled')?.focus();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.screen}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      // Browsers close a dialog on the second Escape or Back, whatever onCancel says.
      onClose={() => {
        if (dialog.current?.open) return;
        if (onClose) onClose();
        else dialog.current?.showModal();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose?.();
      }}
    >
      {beside && <div className={styles.beside}>{beside}</div>}
      <div className={styles.sheet}>
        <div className={styles.content}>
          {onClose && (
            <button type="button" className={styles.close} onClick={onClose} aria-label="Schließen">
              <X size={22} />
            </button>
          )}
          {children}
        </div>
      </div>
    </dialog>
  );
}

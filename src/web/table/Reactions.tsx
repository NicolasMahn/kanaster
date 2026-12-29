import { Smile } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { REACTIONS, type Reaction } from '../../shared/protocol';
import styles from './Reactions.module.css';

export function SentReaction({ name, reaction }: { name: string; reaction: Reaction }) {
  return (
    <span className={styles.sent} role="img" aria-label={`${name}: ${reaction}`}>
      {reaction}
    </span>
  );
}

interface Props {
  own: Reaction | undefined;
  /** Null while the player cannot send a reaction. */
  react: ((reaction: Reaction) => void) | null;
}

/** Opens the choices above the button, which then shows what the player has sent. */
export function ReactionPicker({ own, react }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!picker.current?.contains(target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Or a sheet around the choices would close as well.
      event.preventDefault();
      setIsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={picker} className={styles.picker}>
      <button
        type="button"
        className={styles.toggle}
        disabled={!react}
        aria-label={own ? `Gesendet: ${own}` : 'Emoji senden'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {own ?? <Smile size={20} />}
      </button>
      {isOpen && (
        <div className={styles.choices} role="group" aria-label="Emojis">
          {REACTIONS.map((reaction) => (
            <button
              key={reaction}
              type="button"
              disabled={!react}
              onClick={() => {
                react?.(reaction);
                setIsOpen(false);
              }}
            >
              {reaction}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

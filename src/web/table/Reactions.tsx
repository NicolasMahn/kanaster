import { SmilePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { REACTIONS, type Reaction } from '../../shared/protocol';
import styles from './Reactions.module.css';

/** Null while the player cannot send a reaction. */
type SendReaction = ((reaction: Reaction) => void) | null;

export function ReactionBubble({ name, reaction }: { name: string; reaction: Reaction }) {
  return (
    <span className={styles.bubble} role="img" aria-label={`${name}: ${reaction}`}>
      {reaction}
    </span>
  );
}

export function ReactionChoices({ react }: { react: SendReaction }) {
  return (
    <div className={styles.choices} role="group" aria-label="Emojis">
      {REACTIONS.map((reaction) => (
        <button key={reaction} type="button" disabled={!react} onClick={() => react?.(reaction)}>
          {reaction}
        </button>
      ))}
    </div>
  );
}

/** Opens the choices above the button, which then shows what the player has sent. */
export function ReactionPicker({ own, react }: { own: Reaction | undefined; react: SendReaction }) {
  const [isOpen, setIsOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!picker.current?.contains(target as Node)) setIsOpen(false);
    };
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') setIsOpen(false);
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
        {own ? <span className={styles.bubble}>{own}</span> : <SmilePlus size={24} />}
      </button>
      {isOpen && (
        <div className={styles.popup}>
          <ReactionChoices
            react={
              react &&
              ((reaction) => {
                react(reaction);
                setIsOpen(false);
              })
            }
          />
        </div>
      )}
    </div>
  );
}

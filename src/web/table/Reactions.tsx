import { useEffect, useRef, useState } from 'react';
import { REACTIONS, type Reaction } from '../../shared/protocol';
import { ReactionArt, reactionName } from './ReactionArt';
import styles from './Reactions.module.css';

export function SentReaction({ name, reaction }: { name: string; reaction: Reaction }) {
  return (
    <span className={styles.sent} role="img" aria-label={`${name}: ${reactionName(reaction)}`}>
      <ReactionArt reaction={reaction} />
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
        aria-label={own ? `Gesendet: ${reactionName(own)}` : 'Reagieren'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {own ? <ReactionArt reaction={own} /> : <GrinningCard />}
      </button>
      {isOpen && react && (
        <div className={styles.choices} role="group" aria-label="Reaktionen">
          {REACTIONS.map((reaction) => (
            <button
              key={reaction}
              type="button"
              aria-label={reactionName(reaction)}
              onClick={() => {
                react(reaction);
                setIsOpen(false);
              }}
            >
              <ReactionArt reaction={reaction} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GrinningCard() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="2" width="16" height="20" rx="3" transform="rotate(8 12 12)" />
      <path d="M9.5 8.5v1M15 9.3v1M8 13.5c1 4 6.5 4.5 8 1z" />
    </svg>
  );
}

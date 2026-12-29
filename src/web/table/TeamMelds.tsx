import type { Card } from '../../game/cards';
import { isWild } from '../../game/cards';
import {
  CANASTA_BONUS,
  canastaOf,
  type CanastaKind,
  type Meld,
  type MeldKind,
} from '../../game/melds';
import { TABLES, type Team } from '../../game/tables';
import type { PlayerView } from '../../game/types';
import { CardFace } from './CardFace';
import { canastaTone, isRed, meldName, sortedHand, teamTone } from './presentation';
import { SuitIcon } from './SuitIcon';
import styles from './TeamMelds.module.css';

interface Props {
  view: PlayerView;
  team: Team;
  /** Whose cards these are. */
  name: string;
  /** Lays the selected cards on a meld. Returns null where that is not possible. */
  layOn?: (kind: MeldKind) => (() => void) | null;
}

export function TeamMelds({ view, team, name, layOn }: Props) {
  const { melds, redThrees, score } = view.teams[team] ?? { melds: [], redThrees: [], score: 0 };
  return (
    <section
      className={styles.team}
      data-own={team === view.team}
      aria-label={`Ausgelegt von ${name}`}
      style={teamTone(team, view.team, TABLES[view.players].teams)}
    >
      <p className={styles.owner}>
        <span className={styles.name}>{name}</span>
        <span aria-label={`${score} Punkte`}>{score}</span>
        {redThrees.length > 0 && (
          <span className={styles.redThrees} aria-label={`${redThrees.length} rote Dreien`}>
            {redThrees.map((card) => (
              <span key={card.id}>3{card.suit && <SuitIcon suit={card.suit} />}</span>
            ))}
          </span>
        )}
        {melds.length === 0 && <span className={styles.nothing}>noch nichts ausgelegt</span>}
      </p>
      {melds.length > 0 && (
        <div className={styles.melds}>
          {melds.map((meld) => (
            <LaidMeld key={meld.kind} meld={meld} onLay={layOn?.(meld.kind) ?? null} />
          ))}
        </div>
      )}
    </section>
  );
}

/** A meld lies open until it is a canasta. Then it is closed into one pile, as on a real table. */
function LaidMeld({ meld, onLay }: { meld: Meld; onLay: (() => void) | null }) {
  const canasta = canastaOf(meld);
  return (
    <button
      type="button"
      className={canasta ? styles.canasta : styles.fan}
      disabled={!onLay}
      onClick={onLay ?? undefined}
      aria-label={describe(meld)}
    >
      {canasta ? (
        <Closed meld={meld} canasta={canasta} />
      ) : (
        sortedHand(meld.cards)
          .reverse()
          .map((card) => (
            <span key={card.id} className={styles.fanned} data-card={card.id}>
              <CardFace card={card} />
            </span>
          ))
      )}
      <span key={meld.cards.length} className={styles.size}>
        {meld.cards.length}
      </span>
    </button>
  );
}

function Closed({ meld, canasta }: { meld: Meld; canasta: CanastaKind }) {
  const { background, color } = canastaTone(canasta);
  const top = topOf(meld, canasta);
  return (
    <>
      {top && <CardFace card={top} isPlain />}
      <span className={styles.bonus} style={{ background, color }}>
        {CANASTA_BONUS[canasta]}
      </span>
    </>
  );
}

/** A red card on top of a pure canasta, a black one on a mixed one. */
function topOf({ cards }: Meld, canasta: CanastaKind): Card | undefined {
  const naturals = cards.filter((card) => !isWild(card));
  return naturals.find((card) => isRed(card) === (canasta === 'pure')) ?? naturals[0] ?? cards[0];
}

function describe(meld: Meld): string {
  const canasta = canastaOf(meld);
  const wilds = meld.kind === 'wild' ? 0 : meld.cards.filter(isWild).length;
  return [
    `${meld.cards.length} mal ${meldName(meld.kind)}`,
    wilds > 0 && `davon ${wilds} Joker`,
    canasta && canastaTone(canasta).name,
  ]
    .filter(Boolean)
    .join(', ');
}

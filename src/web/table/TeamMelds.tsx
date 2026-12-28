import { isWild } from '../../game/cards';
import { canastaOf, type Meld, type MeldKind } from '../../game/melds';
import { TABLES, type Team } from '../../game/tables';
import type { PlayerView } from '../../game/types';
import { CardFace } from './CardFace';
import { canastaTone, meldLabel, meldName, sortedHand, teamTone } from './presentation';
import { StarIcon, SuitIcon } from './SuitIcon';
import styles from './TeamMelds.module.css';

interface Props {
  view: PlayerView;
  team: Team;
  /** Lays the selected cards on a meld. Returns null where that is not possible. */
  layOn?: (kind: MeldKind) => (() => void) | null;
}

export function TeamMelds({ view, team, layOn }: Props) {
  const { melds, redThrees, score } = view.teams[team] ?? {
    melds: [],
    redThrees: [],
    score: 0,
  };
  const isOwn = team === view.team;
  return (
    <section
      className={styles.team}
      data-own={isOwn}
      style={teamTone(team, view.team, TABLES[view.players].teams)}
    >
      <span className={styles.score} aria-label={`${score} Punkte`}>
        {score}
      </span>
      {redThrees.length > 0 && (
        <span className={styles.redThrees} aria-label={`${redThrees.length} rote Dreien`}>
          {redThrees.map((card) => (
            <span key={card.id}>3{card.suit && <SuitIcon suit={card.suit} />}</span>
          ))}
        </span>
      )}
      {melds.map((meld) =>
        isOwn && !canastaOf(meld) ? (
          <Fan key={meld.kind} meld={meld} onLay={layOn?.(meld.kind) ?? null} />
        ) : (
          <Token key={meld.kind} meld={meld} onLay={layOn?.(meld.kind) ?? null} />
        ),
      )}
    </section>
  );
}

interface MeldProps {
  meld: Meld;
  onLay: (() => void) | null;
}

function Fan({ meld, onLay }: MeldProps) {
  return (
    <button
      type="button"
      className={styles.fan}
      disabled={!onLay}
      onClick={onLay ?? undefined}
      aria-label={describe(meld)}
    >
      {sortedHand(meld.cards)
        .reverse()
        .map((card) => (
          <span key={card.id} className={styles.fanned} data-card={card.id}>
            <CardFace card={card} />
          </span>
        ))}
    </button>
  );
}

/** A meld as one small card: its rank, how many cards it has and how many of them are jokers. */
function Token({ meld, onLay }: MeldProps) {
  const canasta = canastaOf(meld);
  const wilds = meld.kind === 'wild' ? 0 : meld.cards.filter(isWild).length;
  const tone = canasta && canastaTone(canasta);
  return (
    <button
      type="button"
      className={styles.token}
      data-canasta={canasta !== null}
      disabled={!onLay}
      onClick={onLay ?? undefined}
      style={tone ? { background: tone.background, color: tone.color } : undefined}
      aria-label={describe(meld)}
    >
      <span className={styles.rank}>
        {meld.kind === 'wild' ? <StarIcon /> : meldLabel(meld.kind)}
      </span>
      <span key={meld.cards.length} className={styles.size}>
        {meld.cards.length}
      </span>
      {wilds > 0 && (
        <span className={styles.wilds}>
          {Array.from({ length: wilds }, (_, index) => (
            <StarIcon key={index} />
          ))}
        </span>
      )}
    </button>
  );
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

import { BookOpen, LogOut, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { blocksPile, type Card } from '../../game/cards';
import type { Action, PlayerView } from '../../game/types';
import type { PlayerMessage, Reaction, RoomView, ServerMessage } from '../../shared/protocol';
import type { Reactions } from '../connection';
import { BotLevelPicker } from '../ui/BotLevelPicker';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Center } from './Center';
import { FAULT_TEXTS } from './faults';
import { Hand } from './Hand';
import { meldLabel } from './presentation';
import { ReactionPicker } from './Reactions';
import { RoundOver } from './RoundOver';
import { Rules } from './Rules';
import { GameScores, teamName } from './Scores';
import { Seats } from './Seats';
import styles from './Table.module.css';
import { TeamMelds } from './TeamMelds';
import {
  discardFault,
  isMyTurn,
  layOnOption,
  layOption,
  pointsOfMelds,
  suggestedTake,
  takeOption,
  type Option,
} from './turn';

interface Props {
  room: RoomView;
  game: PlayerView;
  refusal: Extract<ServerMessage, { type: 'refused' }>['reason'] | null;
  isWaiting: boolean;
  reactions: Reactions;
  send: (message: PlayerMessage) => void;
  /** Null while the player cannot send a reaction. */
  react: ((reaction: Reaction) => void) | null;
  onLeave: () => void;
}

const NOTHING: ReadonlySet<number> = new Set();
/** With more melds than this on the table, a phone needs smaller cards. */
const CROWDED_MELDS = 12;

// eslint-disable-next-line complexity
export function Table({ room, game, refusal, isWaiting, reactions, send, react, onLeave }: Props) {
  const [chosen, setChosen] = useState(NOTHING);
  const [sheet, setSheet] = useState<'menu' | 'rules' | 'leave' | null>(null);

  const selected = game.hand.filter((card) => chosen.has(card.id));
  const isTurn = isMyTurn(game);
  const canAct = isTurn && !isWaiting;
  const isDrawing = canAct && game.status.phase === 'draw';
  const isPlaying = canAct && game.status.phase === 'play';

  useEffect(() => {
    document.title = isTurn ? 'Du bist dran! · Kanaster' : 'Kanaster';
    // Browsers refuse to vibrate, loudly, before the first tap. Safari cannot vibrate at all.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (isTurn && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
  }, [isTurn]);

  const act = (action: Action) => {
    send({ type: 'play', action, at: room.moves });
    setChosen(NOTHING);
  };
  const toggle = (card: Card) =>
    setChosen((before) => {
      const after = new Set(before);
      if (!after.delete(card.id)) after.add(card.id);
      return after;
    });

  const take = takeOption(game, selected);
  const suggestion = isDrawing && selected.length === 0 ? suggestedTake(game) : null;
  // The first tap shows which cards the pile would cost, the second one takes it.
  const takePile =
    isDrawing && (suggestion || take.fault === null)
      ? () => {
          if (take.fault === null) act(take.action);
          else setChosen(new Set(suggestion?.map((card) => card.id)));
        }
      : null;
  const draw = isDrawing
    ? () => act(game.stock > 0 ? { type: 'draw' } : { type: 'endRound' })
    : null;

  const lay = layOption(game, selected);
  const [single] = selected.length === 1 ? selected : [];
  const discard =
    isPlaying && single && discardFault(game) === null
      ? () => act({ type: 'discard', card: single.id })
      : null;

  const absent = room.seats.findIndex((seat) => seat && !seat.connected && !seat.standIn);
  const isCrowded = game.teams.flatMap((team) => team.melds).length > CROWDED_MELDS;
  const otherTeams = game.teams.map((_, team) => team).filter((team) => team !== game.team);

  return (
    <main className={styles.table} data-turn={isTurn} data-crowded={isCrowded}>
      <header className={styles.top}>
        <Seats view={game} seats={room.seats} reactions={reactions} />
        <button
          type="button"
          className={styles.menu}
          onClick={() => setSheet('menu')}
          aria-label="Punkte und Regeln"
        >
          <Menu size={24} />
        </button>
      </header>

      <div className={styles.felt}>
        <div className={styles.others}>
          {otherTeams.map((team) => (
            <TeamMelds key={team} view={game} team={team} name={teamName(game, room.seats, team)} />
          ))}
        </div>
        <Center view={game} seats={room.seats} onStock={draw} onPile={takePile ?? discard} />
        <TeamMelds
          view={game}
          team={game.team}
          name={teamName(game, room.seats, game.team)}
          layOn={(kind) => {
            const option = isPlaying ? layOnOption(game, kind, selected) : null;
            return option?.fault === null ? () => act(option.action) : null;
          }}
        />
      </div>

      <section className={styles.dock} aria-label="Deine Karten">
        {absent >= 0 && (
          <div className={styles.absent}>
            <span>{room.seats[absent]?.name} ist nicht verbunden.</span>
            <button type="button" onClick={() => send({ type: 'standIn', seat: absent })}>
              Bot spielen lassen
            </button>
          </div>
        )}
        <div className={styles.status}>
          <p className={styles.hint} role="status">
            {refusal ? FAULT_TEXTS[refusal] : hint(room, game, selected, { take, lay, suggestion })}
          </p>
          <ReactionPicker own={reactions.get(room.seat)?.reaction} react={react} />
        </div>
        <Hand hand={game.hand} selected={chosen} onToggle={toggle} />
        <div className={styles.actions}>
          {game.status.phase === 'draw' ? (
            <>
              <Button
                tone={isTurn ? 'primary' : 'plain'}
                disabled={!draw}
                onClick={draw ?? undefined}
              >
                {game.stock > 0 ? 'Karte ziehen' : 'Runde beenden'}
              </Button>
              <Button disabled={!takePile} onClick={takePile ?? undefined}>
                Stapel nehmen
              </Button>
            </>
          ) : (
            <>
              <Button
                disabled={!isPlaying || lay.fault !== null || selected.length === 0}
                onClick={() => act(lay.action)}
              >
                Auslegen
              </Button>
              <Button
                tone={isTurn ? 'primary' : 'plain'}
                disabled={!discard}
                onClick={discard ?? undefined}
              >
                {single && blocksPile(single) && isPlaying ? 'Abwerfen & blockieren' : 'Abwerfen'}
              </Button>
            </>
          )}
        </div>
      </section>

      {sheet === 'rules' && (
        <Sheet label="Regeln" onClose={() => setSheet(null)}>
          <Rules />
        </Sheet>
      )}
      {sheet === 'menu' && (
        <Sheet label="Punkte und Regeln" onClose={() => setSheet(null)}>
          <div className={styles.sheet}>
            <GameScores view={game} seats={room.seats} />
            {room.seats.some((seat) => seat?.kind === 'bot') && (
              <BotLevelPicker
                level={room.botLevel}
                onChange={(level) => send({ type: 'botLevel', level })}
              />
            )}
            <Button onClick={() => setSheet('rules')}>
              <BookOpen size={18} />
              Regeln
            </Button>
            <Button onClick={() => setSheet('leave')}>
              <LogOut size={18} />
              Tisch verlassen
            </Button>
          </div>
        </Sheet>
      )}
      {sheet === 'leave' && (
        <Sheet label="Tisch verlassen" onClose={() => setSheet(null)}>
          <div className={styles.sheet}>
            <p>Ein Bot spielt für dich weiter.</p>
            <Button tone="primary" onClick={onLeave}>
              Tisch verlassen
            </Button>
          </div>
        </Sheet>
      )}
      {game.status.phase === 'over' && (
        <RoundOver
          room={room}
          game={game}
          isWaiting={isWaiting}
          reactions={reactions}
          send={send}
          react={react}
          onLeave={onLeave}
        />
      )}
    </main>
  );
}

function hint(
  room: RoomView,
  game: PlayerView,
  selected: readonly Card[],
  options: { take: Option; lay: Option; suggestion: Card[] | null },
): string {
  const { status } = game;
  if (status.phase === 'over') return '';
  if (status.turn !== game.seat) return `${room.seats[status.turn]?.name ?? ''} ist dran`;

  if (status.phase === 'draw') {
    if (selected.length > 0) return describe(options.take, game);
    if (options.suggestion) return 'Du bist dran. Du kannst den Stapel nehmen.';
    return game.pile.blocker ? 'Du bist dran. Der Stapel ist blockiert.' : 'Du bist dran.';
  }
  if (selected.length === 0) return 'Leg aus oder wirf eine Karte ab.';
  if (selected.length === 1 && options.lay.fault !== null) {
    const fault = discardFault(game);
    return fault ? FAULT_TEXTS[fault] : '';
  }
  return describe(options.lay, game);
}

function describe({ fault, melds }: Option, game: PlayerView): string {
  const points = pointsOfMelds(melds);
  if (fault === 'openingTooLow') {
    return `${points} von ${game.openingMinimum} Punkten für die erste Auslage`;
  }
  if (fault) return FAULT_TEXTS[fault];
  const cards = melds.map((meld) => `${meld.cards.length}× ${meldLabel(meld.kind)}`).join(' + ');
  return `${cards}, ${points} Punkte`;
}

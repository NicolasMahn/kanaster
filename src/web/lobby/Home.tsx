import { useState } from 'react';
import type { PlayerCount } from '../../game/tables';
import { ROOM_CODE } from '../../shared/protocol';
import { openTable } from '../api';
import { lastTable, rememberedName } from '../memory';
import { Button, ButtonLink } from '../ui/Button';
import { CardFan } from './CardFan';
import styles from './lobby.module.css';

const TABLE_SIZES: { players: PlayerCount; teams: string }[] = [
  { players: 3, teams: 'jeder für sich' },
  { players: 4, teams: '2 Paare' },
  { players: 6, teams: '3 Paare' },
];

interface Props {
  onSeated: (code: string, token: string, name: string) => void;
}

export function Home({ onSeated }: Props) {
  const [name, setName] = useState(rememberedName);
  const [players, setPlayers] = useState<PlayerCount>(4);
  const [code, setCode] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [hasFailed, setFailed] = useState(false);
  const last = lastTable();

  const open = async () => {
    setBusy(true);
    const seat = await openTable(name.trim(), players).catch(() => null);
    setBusy(false);
    setFailed(!seat);
    if (seat) onSeated(seat.code, seat.token, name.trim());
  };

  return (
    <main className={styles.page}>
      <CardFan />
      <h1 className={styles.wordmark}>Kanaster</h1>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void open();
        }}
      >
        <input
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Dein Name"
          aria-label="Dein Name"
          maxLength={16}
          autoComplete="given-name"
        />
        <div className={styles.sizes} role="radiogroup" aria-label="Spieler am Tisch">
          {TABLE_SIZES.map((size) => (
            <button
              key={size.players}
              type="button"
              role="radio"
              aria-checked={players === size.players}
              className={styles.size}
              onClick={() => setPlayers(size.players)}
            >
              <strong>{size.players}</strong>
              <span>{size.teams}</span>
            </button>
          ))}
        </div>
        <Button tone="primary" type="submit" disabled={isBusy || name.trim() === ''}>
          Tisch eröffnen
        </Button>
        {hasFailed && (
          <p className={styles.problem} role="alert">
            Das hat nicht geklappt. Versuch es gleich noch einmal.
          </p>
        )}
      </form>

      <form
        className={styles.join}
        onSubmit={(event) => {
          event.preventDefault();
          window.location.assign(`/${code}`);
        }}
      >
        <input
          className={styles.input}
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase().trim())}
          placeholder="Tischcode"
          aria-label="Tischcode"
          maxLength={5}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
        />
        <Button type="submit" disabled={!ROOM_CODE.test(code)}>
          Beitreten
        </Button>
      </form>

      {last && (
        <a className={styles.back} href={`/${last}`}>
          Zurück an Tisch {last}
        </a>
      )}

      <ButtonLink className={styles.moreGames} href="https://games.nicolas-mahn.de">
        Weitere Spiele
      </ButtonLink>
    </main>
  );
}

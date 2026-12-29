import { useEffect, useState, useSyncExternalStore } from 'react';
import { RoomConnection } from './connection';
import { Lobby } from './lobby/Lobby';
import { animateCards } from './table/animateCards';
import { Table } from './table/Table';
import { ConnectionNotice } from './ui/ConnectionNotice';

interface Props {
  code: string;
  token: string;
  onLeave: () => void;
  onUnknown: () => void;
}

export function Room({ code, token, onLeave, onUnknown }: Props) {
  const [connection] = useState(() => new RoomConnection(code, token, animateCards));
  const state = useSyncExternalStore(connection.subscribe, connection.current);
  const { room, status } = state;

  const [isLeaving, setIsLeaving] = useState(false);
  const isGone = status === 'unknown';

  // The seat is forgotten only once the server has freed it, or nobody could take it again.
  useEffect(() => {
    if (isLeaving && (isGone || !state.isWaiting)) onLeave();
    else if (isGone) onUnknown();
  }, [isLeaving, isGone, state.isWaiting, onLeave, onUnknown]);

  // One at a time. It shows for longer than the pause the server asks for.
  const canReact = status === 'open' && room !== null && !state.reactions.has(room.seat);

  const leave = () => {
    connection.send({ type: 'leave' });
    setIsLeaving(true);
  };

  return (
    <>
      {(status === 'connecting' || state.isWaiting) && (
        <ConnectionNotice isConnected={status === 'open'} isWaiting={state.isWaiting} />
      )}
      {room?.game ? (
        <Table
          room={room}
          game={room.game}
          refusal={state.refusal}
          isWaiting={state.isWaiting}
          reactions={state.reactions}
          send={connection.send}
          react={canReact ? connection.react : null}
          onLeave={leave}
        />
      ) : (
        room && (
          <Lobby room={room} isWaiting={state.isWaiting} send={connection.send} onLeave={leave} />
        )
      )}
    </>
  );
}

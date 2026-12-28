import type { RuleFault } from '../../game/types';
import type { RoomFault } from '../../shared/protocol';

/** What to tell a player whose move is not allowed. */
export const FAULT_TEXTS: Record<RuleFault | RoomFault, string> = {
  cardsDontMatch: 'Diese Karten passen nicht zusammen.',
  meldTooSmall: 'Du brauchst mindestens drei Karten.',
  tooFewNaturals: 'Mindestens zwei echte Karten müssen dabei sein.',
  tooManyWilds: 'Höchstens drei Joker in einer Reihe.',
  blackThreesOnly: 'Schwarze Dreien gehen nur unter sich.',
  blackThreesOnlyGoingOut: 'Schwarze Dreien darfst du nur beim Ausmachen legen.',
  openingTooLow: 'Das sind noch zu wenig Punkte für die erste Auslage.',
  needsCanasta: 'Ohne Kanaster musst du mindestens zwei Karten behalten.',
  pileEmpty: 'Der Stapel ist leer.',
  pileTopCannotBeTaken: 'Auf einer Drei oder einem Joker kannst du den Stapel nicht nehmen.',
  pileBlocked: 'Der Stapel ist blockiert. Du brauchst zwei gleiche echte Karten.',
  pileNeedsMatch: 'Du brauchst eine gleiche Karte und einen Joker, oder zwei gleiche.',
  notYourTurn: 'Du bist noch nicht dran.',
  roundIsOver: 'Die Runde ist vorbei.',
  drawFirst: 'Zieh zuerst eine Karte oder nimm den Stapel.',
  alreadyDrew: 'Du hast schon gezogen.',
  stockEmpty: 'Es sind keine Karten mehr da.',
  stockNotEmpty: 'Es sind noch Karten zum Ziehen da.',
  cardNotInHand: 'Diese Karte hast du nicht mehr.',
  nothingToLay: 'Wähle zuerst Karten aus.',
  roomFull: 'Der Tisch ist voll.',
  seatTaken: 'Der Platz ist schon besetzt.',
  gameRunning: 'Das Spiel läuft schon.',
  gameNotRunning: 'Das Spiel hat noch nicht begonnen.',
  playerIsHere: 'Dieser Spieler ist noch da.',
};

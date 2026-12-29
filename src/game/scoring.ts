import { pointsOf, type Card } from './cards';
import { canastaOf, CANASTA_BONUS, type CanastaKind, type Meld } from './melds';

export interface TeamResult {
  cards: number;
  canastas: CanastaKind[];
  canastaBonus: number;
  redThrees: number;
  goingOut: number;
  leftInHand: number;
  total: number;
}

const GOING_OUT = 100;
const GOING_OUT_CONCEALED = 200;
const RED_THREE = 100;

export function scoreTeam(team: {
  melds: readonly Meld[];
  redThrees: number;
  hands: readonly (readonly Card[])[];
  wentOut: 'no' | 'yes' | 'concealed';
  redThreesInPlay: number;
}): TeamResult {
  const cards = pointsOf(team.melds.flatMap((meld) => meld.cards));
  const canastas = team.melds.map(canastaOf).filter((kind) => kind !== null);
  const canastaBonus = canastas.reduce((sum, kind) => sum + CANASTA_BONUS[kind], 0);
  const goingOut = { no: 0, yes: GOING_OUT, concealed: GOING_OUT_CONCEALED }[team.wentOut];
  const leftInHand = -pointsOf(team.hands.flat());

  // One team holding every red three counts them twice. Without a meld they count against it.
  const threes = team.redThrees * RED_THREE * (team.redThrees === team.redThreesInPlay ? 2 : 1);
  const redThrees = team.melds.length > 0 || threes === 0 ? threes : -threes;

  return {
    cards,
    canastas,
    canastaBonus,
    redThrees,
    goingOut,
    leftInHand,
    total: cards + canastaBonus + redThrees + goingOut + leftInHand,
  };
}

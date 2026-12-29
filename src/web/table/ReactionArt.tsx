import type { ReactNode } from 'react';
import type { Suit } from '../../game/cards';
import type { Reaction } from '../../shared/protocol';
import styles from './ReactionArt.module.css';
import { SuitShape } from './SuitIcon';

/*
 * The cards themselves make the faces. At a seat a drawing is about 30 pixels high, so each one has
 * a single idea, thick lines and its own outline. Everything is drawn on 64 by 48 units.
 */

const OUTLINE = 2.4;

interface CardProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  tilt?: number;
  fill?: string;
  edge?: string;
  /** Drawn around the middle of the card, and tilted with it. */
  children?: ReactNode;
}

function Card({
  x,
  y,
  width = 32,
  height = 38,
  tilt = 0,
  fill = 'var(--paper)',
  edge = 'var(--ink)',
  children,
}: CardProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={Math.min(width, height) * 0.18}
        fill={fill}
        stroke={edge}
        strokeWidth={OUTLINE}
      />
      {children}
    </g>
  );
}

interface PipProps {
  suit: Suit;
  x: number;
  y: number;
  size: number;
  tone?: string;
}

function Pip({ suit, x, y, size, tone }: PipProps) {
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}>
      <SuitShape suit={suit} tone={tone} />
    </g>
  );
}

function Line({
  d,
  color = 'var(--ink)',
  width = OUTLINE,
}: {
  d: string;
  color?: string;
  width?: number;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** A filled shape with the outline that everything here has. */
function Shape({ d, fill, width = OUTLINE }: { d: string; fill: string; width?: number }) {
  return <path d={d} fill={fill} stroke="var(--ink)" strokeWidth={width} strokeLinejoin="round" />;
}

/** Two eyes around the middle. `look` moves the pupils. */
function Eyes({
  y,
  apart = 7,
  size = 5,
  look = [0, 0],
}: {
  y: number;
  apart?: number;
  size?: number;
  look?: [x: number, y: number];
}) {
  return [-apart, apart].map((x) => (
    <g key={x}>
      <circle cx={x} cy={y} r={size} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.8} />
      <circle cx={x + look[0]} cy={y + look[1]} r={size * 0.45} fill="var(--ink)" />
    </g>
  ));
}

function Drop({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <Shape
        d="M0 -5C2.5 -1.5 3.5 0 3.5 2A3.5 3.5 0 0 1 -3.5 2C-3.5 0 -2.5 -1.5 0 -5Z"
        fill="var(--sky)"
        width={1.6}
      />
    </g>
  );
}

function Word({
  x,
  y,
  size,
  tilt = 0,
  children,
}: {
  x: number;
  y: number;
  size: number;
  tilt?: number;
  children: string;
}) {
  return (
    <text
      className={styles.word}
      fontSize={size}
      transform={`translate(${x} ${y}) rotate(${tilt})`}
    >
      {children}
    </text>
  );
}

/** A mitten from above, for holding on to something. */
function Fist({ x, y, tilt = 0, fill }: { x: number; y: number; tilt?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect
        x={-5}
        y={-4.5}
        width={10}
        height={9}
        rx={4}
        fill={fill}
        stroke="var(--ink)"
        strokeWidth={2}
      />
      <Line d="M-1.6 -0.5V3M1.8 -0.5V3" width={1.4} />
    </g>
  );
}

/** An open hand with its fingers up. */
function Palm({ x, y, tilt = 0, fill }: { x: number; y: number; tilt?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <Shape
        d="M-6 8V-6a2 2 0 0 1 4 0V-9a2 2 0 0 1 4 0V-7.5a2 2 0 0 1 4 0V1L8.5 -2a2.2 2.2 0 0 1 3.2 3L6.5 8.5A6 6 0 0 1 2 11H-2A5 5 0 0 1 -6 8Z"
        fill={fill}
        width={2}
      />
      <Line d="M-2 -6V0M2 -7V0" width={1.4} />
    </g>
  );
}

function Grrr() {
  return (
    <>
      <Card x={32} y={19} width={38} height={33} fill="var(--red)">
        <Eyes y={-4} apart={8} size={5} look={[0, 1]} />
        <Shape
          d="M-16 -13L-2 -6.5V-3.5L-15 -8.5ZM16 -13L2 -6.5V-3.5L15 -8.5Z"
          fill="var(--ink)"
          width={1}
        />
        <rect
          x={-11}
          y={3.5}
          width={22}
          height={9}
          rx={2.5}
          fill="var(--paper)"
          stroke="var(--ink)"
          strokeWidth={2}
        />
        <Line d="M-11 8H11M-5.5 3.5V12.5M0 3.5V12.5M5.5 3.5V12.5" width={1.4} />
      </Card>
      <Word x={32} y={46} size={18} tilt={-3}>
        GRRR
      </Word>
    </>
  );
}

function Haha() {
  return (
    <>
      <Shape
        d="M18 19C16 9 10 7 5 10C7 2 19 0 24 8L32 2L40 8C45 0 57 2 59 10C54 7 48 9 46 19Z"
        fill="var(--red)"
      />
      <Card x={32} y={29} width={31} height={33} fill="var(--paper-wild)">
        <Line d="M-12 -5Q-8 -11 -4 -5M4 -5Q8 -11 12 -5" width={2.6} />
        <Shape
          d="M-11.5 -0.5H11.5C11.5 8 7 13 0 13S-11.5 8 -11.5 -0.5Z"
          fill="var(--back)"
          width={2}
        />
        <path d="M-6 10C-4 6.5 4 6.5 6 10C3 13 -3 13 -6 10Z" fill="var(--coral)" />
      </Card>
      {[5, 32, 59].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={x === 32 ? 4 : 11}
          r={3.4}
          fill="var(--brass)"
          stroke="var(--ink)"
          strokeWidth={1.8}
        />
      ))}
      <Word x={10} y={38} size={16} tilt={-12}>
        HA
      </Word>
      <Word x={54} y={42} size={16} tilt={10}>
        HA
      </Word>
    </>
  );
}

function Mine() {
  return (
    <>
      <Card x={32} y={18} width={38} height={33} fill="var(--brass)">
        <Eyes y={-6} apart={8} size={6} look={[0, 2.5]} />
        <Shape d="M-13 2H13C12 9 6 11 0 11S-12 9 -13 2Z" fill="var(--paper)" width={2} />
      </Card>
      <Card x={9} y={37} width={16} height={22} tilt={-38}>
        <Pip suit="spades" x={0} y={-2} size={10} />
      </Card>
      <Card x={54} y={36} width={16} height={22} tilt={34}>
        <Pip suit="clubs" x={0} y={-2} size={10} />
      </Card>
      <Card x={41} y={39} width={16} height={22} tilt={68} fill="var(--paper-wild)" />
      <Card x={25} y={37} width={16} height={22} tilt={-14}>
        <Pip suit="hearts" x={0} y={-1} size={11} />
      </Card>
      <Card x={39} y={38} width={16} height={22} tilt={16}>
        <Pip suit="diamonds" x={0} y={-1} size={11} />
      </Card>
      <Fist x={14} y={32} tilt={24} fill="var(--brass)" />
      <Fist x={51} y={31} tilt={-24} fill="var(--brass)" />
    </>
  );
}

function Thanks() {
  return (
    <>
      <Card x={24} y={24} width={34} height={40} tilt={-5}>
        <Eyes y={-6} apart={7.5} size={5.5} look={[2.5, 1]} />
        {/* Half closed, looking down on whoever threw the card away. */}
        <Shape
          d="M-13.5 -6.5A6 6 0 0 1 -1.5 -6.5ZM1.5 -6.5A6 6 0 0 1 13.5 -6.5Z"
          fill="var(--paper-edge)"
          width={1.8}
        />
        <Line d="M-8 8Q3 13 11 4M9 2.5L12.5 5" width={2.6} />
      </Card>
      <Card x={51} y={20} width={19} height={26} tilt={12}>
        <Pip suit="hearts" x={0} y={-2} size={14} />
      </Card>
      <Fist x={46} y={34} tilt={12} fill="var(--paper)" />
    </>
  );
}

function Canasta() {
  return (
    <>
      {[-72, -48, -24, 0, 24, 48, 72].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 36)`}>
          <Card x={32} y={14} width={14} height={24} fill="var(--red)" />
        </g>
      ))}
      <Card x={32} y={31} width={29} height={31}>
        <Shape
          d="M-13 -8H13V-4C13 1 3 2 1.5 -4H-1.5C-3 2 -13 1 -13 -4Z"
          fill="var(--ink)"
          width={1.5}
        />
        <Line d="M-9 -5.5L-6.5 -3M5 -5.5L7.5 -3" color="var(--paper)" width={1.5} />
        <Shape d="M-8 4H8C7.5 9 4 11 0 11S-7.5 9 -8 4Z" fill="var(--paper)" width={2} />
      </Card>
    </>
  );
}

function Blocked() {
  return (
    <>
      <Card x={23} y={24} width={35} height={43} tilt={-4} fill="var(--ink)" edge="var(--paper)">
        <text className={styles.rank} x={-10.5} y={-8.5} fontSize={13}>
          3
        </text>
        <Pip suit="clubs" x={0} y={-13} size={10} tone="var(--paper)" />
        <Eyes y={1} apart={7.5} size={5.2} look={[1.5, 1]} />
        <path d="M-15 -7L-1 -1V2L-14 -1.5ZM15 -8L1 -1V2L14 -2Z" fill="var(--paper)" />
        <Line d="M-9 15Q-2 9 5 14" color="var(--paper)" width={2.6} />
      </Card>
      <circle cx={49} cy={33} r={12.5} fill="var(--red)" stroke="var(--paper)" strokeWidth={2.6} />
      <rect x={41} y={30} width={16} height={6} rx={1.5} fill="var(--paper)" />
    </>
  );
}

function Bye() {
  return (
    <>
      <Card x={24} y={24} width={34} height={40} tilt={-8}>
        <circle cx={-7.5} cy={-7} r={5} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.8} />
        <circle cx={-6} cy={-6.5} r={2.3} fill="var(--ink)" />
        <Line d="M3 -8L10 -5.5L3 -3" />
        <Shape d="M-11 2H11C10 9 6 11 0 11S-10 9 -11 2Z" fill="var(--back)" width={2} />
        <Shape d="M-3 6.5H6V12A4.5 4.5 0 0 1 -3 12Z" fill="var(--coral)" width={1.8} />
      </Card>
      <Palm x={50} y={26} tilt={14} fill="var(--paper)" />
      <Line d="M41 9Q44 5 48 5M60 34Q58 40 54 42" color="var(--brass)" />
    </>
  );
}

function Sleeping() {
  return (
    <>
      <Card x={23} y={27} width={34} height={36} tilt={-14}>
        <Line d="M-12.5 -4Q-8 1 -3.5 -4M3.5 -4Q8 1 12.5 -4" width={2.6} />
        <ellipse
          cx={1}
          cy={8.5}
          rx={4}
          ry={4.5}
          fill="var(--back)"
          stroke="var(--ink)"
          strokeWidth={2}
        />
      </Card>
      <Word x={44} y={43} size={14}>
        Z
      </Word>
      <Word x={50} y={31} size={18} tilt={8}>
        Z
      </Word>
      <Word x={55} y={17} size={23} tilt={14}>
        Z
      </Word>
    </>
  );
}

function OhNo() {
  return (
    <>
      <Card x={32} y={24} width={36} height={42} tilt={5}>
        <Line d="M-14 -8L-7 -11M-13 -3H-6" width={2.6} />
        <Line d="M-9 13Q-5.5 9 -2 13T5 13T11 12" width={2.6} />
      </Card>
      {/* The arm comes up from the side and the hand covers half the face. */}
      <Line d="M58 45L46 27" color="var(--ink)" width={12} />
      <Line d="M58 45L46 27" color="var(--paper)" width={7.5} />
      <g transform="translate(37 19) rotate(-52) scale(1.25)">
        <Shape
          d="M-6 8V-6a2 2 0 0 1 4 0V-9a2 2 0 0 1 4 0V-7.5a2 2 0 0 1 4 0V8Q0 12 -6 8Z"
          fill="var(--paper)"
          width={2}
        />
        <Line d="M-2 -6V1M2 -7V1" width={1.4} />
      </g>
    </>
  );
}

function Hey() {
  return (
    <>
      <Card x={21} y={24} width={34} height={42} tilt={-4}>
        <Eyes y={-9} apart={7.5} size={6.5} />
        <Shape d="M-8 6C-8 -1 8 -1 8 6V11C8 18 -8 18 -8 11Z" fill="var(--back)" width={2} />
        <path d="M-5 13C-4 9.5 4 9.5 5 13C3 16 -3 16 -5 13Z" fill="var(--coral)" />
      </Card>
      <Word x={49} y={27} size={21} tilt={-10}>
        EY!
      </Word>
    </>
  );
}

function Buried() {
  return (
    <>
      <Card x={32} y={19} width={36} height={34}>
        <Eyes y={-3} apart={7.5} size={6} look={[0, 2.5]} />
        <Line d="M-14 -9L-5 -13M14 -9L5 -13" width={2.6} />
      </Card>
      {[-51, -34, -17, 0, 17, 34, 51].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 58)`}>
          <Card x={32} y={33} width={13} height={21} fill="var(--back)" edge="var(--paper)" />
        </g>
      ))}
      <Drop x={8} y={11} size={1.2} />
      <Drop x={56} y={11} size={1.2} />
    </>
  );
}

function Strong() {
  return (
    <>
      <Card x={23} y={24} width={34} height={40} tilt={-5}>
        <Pip suit="hearts" x={-7.5} y={-6} size={13} />
        <Pip suit="hearts" x={7.5} y={-6} size={13} />
        <Shape d="M-11 4H11C10 11 6 13 0 13S-10 11 -11 4Z" fill="var(--paper)" width={2} />
      </Card>
      <Shape
        d="M41 26L46 20V11C46 6 53 6 53 12V19H58A3 3 0 0 1 60 24A3 3 0 0 1 60 30A3 3 0 0 1 58 35A3 3 0 0 1 56 40H47L41 37Z"
        fill="var(--brass)"
        width={2.2}
      />
      <Line d="M54 25H59M54 30H59M53 35H57" width={1.4} />
    </>
  );
}

/** What a reaction says out loud, and how it looks. */
const REACTION_ART: Record<Reaction, { says: string; Drawing: () => ReactNode }> = {
  haha: { says: 'Haha!', Drawing: Haha },
  grrr: { says: 'Grrr!', Drawing: Grrr },
  mine: { says: 'Alles meins!', Drawing: Mine },
  thanks: { says: 'Danke für die Karte!', Drawing: Thanks },
  canasta: { says: 'Kanaster!', Drawing: Canasta },
  blocked: { says: 'Gesperrt!', Drawing: Blocked },
  bye: { says: 'Tschüss!', Drawing: Bye },
  sleeping: { says: 'Schläfst du?', Drawing: Sleeping },
  ohNo: { says: 'Oh nein!', Drawing: OhNo },
  hey: { says: 'Ey!', Drawing: Hey },
  buried: { says: 'So viele Karten!', Drawing: Buried },
  strong: { says: 'Stark!', Drawing: Strong },
};

export function reactionName(reaction: Reaction): string {
  return REACTION_ART[reaction].says;
}

/** Its size comes from `--reaction`, the height set by whoever shows it. */
export function ReactionArt({ reaction }: { reaction: Reaction }) {
  const { Drawing } = REACTION_ART[reaction];
  return (
    <svg className={styles.art} viewBox="0 0 64 48" aria-hidden="true">
      <Drawing />
    </svg>
  );
}

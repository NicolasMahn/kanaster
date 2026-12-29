import { z } from 'zod';
import { MELD_RANKS } from '../game/cards';
import { BOT_LEVELS } from '../game/levels';
import type { Action } from '../game/types';
import { REACTIONS, type ClientMessage } from '../shared/protocol';

export const nameSchema = z.string().trim().min(1).max(16);
export const playersSchema = z.union([z.literal(3), z.literal(4), z.literal(6)]);

const cardIds = z.array(z.number().int().nonnegative()).max(170);
const meldMove = z.object({ kind: z.enum([...MELD_RANKS, 'wild', '3']), cards: cardIds });

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('draw') }),
  z.object({ type: z.literal('takePile'), use: cardIds, extra: z.array(meldMove).max(13) }),
  z.object({ type: z.literal('lay'), melds: z.array(meldMove).min(1).max(13) }),
  z.object({ type: z.literal('discard'), card: z.number().int().nonnegative() }),
  z.object({ type: z.literal('endRound') }),
]) satisfies z.ZodType<Action>;

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello'), token: z.string().max(64) }),
  z.object({ type: z.literal('sit'), seat: z.number().int().min(0).max(5) }),
  z.object({ type: z.literal('start') }),
  z.object({
    type: z.literal('play'),
    action: actionSchema,
    at: z.number().int().optional(),
  }),
  z.object({ type: z.literal('ping') }),
  z.object({ type: z.literal('react'), reaction: z.enum(REACTIONS) }),
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('standIn'), seat: z.number().int().min(0).max(5) }),
  z.object({ type: z.literal('botLevel'), level: z.enum(BOT_LEVELS) }),
  z.object({ type: z.literal('leave') }),
]) satisfies z.ZodType<ClientMessage>;

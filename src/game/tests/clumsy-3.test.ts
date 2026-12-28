import { test } from 'node:test';
import { simulateClumsyGames } from './simulate';

test('3 bots and clumsy players always have a legal move', () => simulateClumsyGames(3));

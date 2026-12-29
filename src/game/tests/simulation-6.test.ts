import { test } from 'node:test';
import { simulateGames } from './simulate';

test('whole games of 6 bots stay within the rules and find a winner', () => simulateGames(6));

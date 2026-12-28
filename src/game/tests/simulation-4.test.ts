import { test } from 'node:test';
import { simulateGames } from './simulate';

test('whole games of 4 bots stay within the rules and find a winner', () => simulateGames(4));

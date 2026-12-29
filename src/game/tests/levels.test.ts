import assert from 'node:assert/strict';
import { test } from 'node:test';
import { winShare } from './simulate';

const DEALS = 150;

test('hard bots win clearly more often than normal ones', () => {
  const share = winShare('hard', 'normal', DEALS);
  assert.ok(share > 0.54, `hard won ${share}`);
});

test('normal bots win clearly more often than easy ones', () => {
  const share = winShare('normal', 'easy', DEALS);
  assert.ok(share > 0.65, `normal won ${share}`);
});

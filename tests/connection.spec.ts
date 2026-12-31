import { expect, type Page } from '@playwright/test';
import { CLOSE_NOT_UNDERSTOOD, CLOSE_UNKNOWN } from '../src/shared/protocol';
import { button, dock, hand, hint, sitDown } from './pages';
import { test } from './test';

const notice = (page: Page) => page.getByText(/^(Keine|Langsame) Verbindung/);

/** A line that can lose messages while both ends still believe it is open, as in a tunnel. */
async function weakLine(page: Page) {
  const line = {
    sends: true,
    receives: true,
    connections: 0,
    close: (code?: number): Promise<void> =>
      Promise.reject(new Error(`Nothing is connected that could close with ${code}.`)),
  };
  await page.routeWebSocket(/\/live$/, (socket) => {
    const server = socket.connectToServer();
    line.connections++;
    line.close = (code) => socket.close({ code });
    socket.onMessage((message) => line.sends && server.send(message));
    server.onMessage((message) => line.receives && socket.send(message));
  });
  // Lets the tests skip the seconds the page waits before it gives up on a connection.
  await page.clock.install();
  return line;
}

test('a move counts once when only its answer gets lost', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'lostAnswer');
  line.receives = false;
  await button(page, 'Karte ziehen').click();
  await expect(notice(page)).toHaveText('Langsame Verbindung …');

  line.receives = true;
  await page.clock.fastForward(5000);
  await expect(hint(page)).toHaveText('Leg aus oder wirf eine Karte ab.');
  await expect(hand(page)).toHaveCount(6);
  await expect(notice(page)).toBeHidden();
});

test('a move that never arrived is sent again', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'lostMove');
  line.sends = false;
  await button(page, 'Karte ziehen').click();
  await page.clock.fastForward(5000);
  await expect(notice(page)).toHaveText(/dein Zug ist vorgemerkt/);
  await expect(hand(page)).toHaveCount(5);

  line.sends = true;
  await page.clock.fastForward(10_000);
  await expect(hint(page)).toHaveText('Leg aus oder wirf eine Karte ab.');
  await expect(hand(page)).toHaveCount(6);
});

test('a connection that dies in silence is noticed without a tap', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'silence');
  line.sends = false;
  await page.clock.fastForward(8000);
  await page.clock.fastForward(5000);
  await expect(notice(page)).toHaveText('Keine Verbindung, ich versuche es weiter …');

  line.sends = true;
  await page.clock.fastForward(10_000);
  await expect(notice(page)).toBeHidden();
  await expect(dock(page)).toBeVisible();
});

test('a table whose connection was closed comes back by itself', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'closed');
  await line.close();
  await expect.poll(() => line.connections).toBe(2);

  await button(page, 'Karte ziehen').click();
  await expect(hand(page)).toHaveCount(6);
});

test('a player whose seat the server no longer knows can take a new one', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'closed');
  await line.close(CLOSE_UNKNOWN);
  await expect(page.getByLabel('Dein Name')).toBeVisible();
  await expect(dock(page)).toBeHidden();
});

test('a page older than the server loads the new one', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'closed');
  const loaded = page.waitForEvent('load');
  await line.close(CLOSE_NOT_UNDERSTOOD);
  await loaded;
  await expect(dock(page)).toBeVisible();
});

test('a reaction that got lost does not turn up later', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'lostReaction');
  line.sends = false;
  await button(page, 'Reagieren').click();
  await button(page, 'Haha!').click();
  await button(page, 'Reagieren').click();
  await page.clock.fastForward(8000);
  await page.clock.fastForward(5000);
  await expect(notice(page)).toBeVisible();
  await expect(button(page, 'Reagieren')).toBeDisabled();
  await expect(button(page, 'Haha!')).toBeHidden();

  line.sends = true;
  await page.clock.fastForward(10_000);
  await expect(notice(page)).toBeHidden();
  await button(page, 'Karte ziehen').click();
  await expect(hand(page)).toHaveCount(6);
  await expect(button(page, 'Reagieren')).toBeEnabled();
});

test('an invitation opened without a network waits instead of calling the table gone', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill('Nicolas');
  await page.getByRole('button', { name: 'Tisch eröffnen' }).click();
  await expect(page.getByText('Nicolas (du)')).toBeVisible();
  await page.evaluate(() => localStorage.clear());

  await page.route('**/api/rooms/*', (route) => route.abort());
  await page.reload();
  await expect(notice(page)).toBeVisible();
  await page.unroute('**/api/rooms/*');
  await expect(page.getByText('Nicolas wartet auf dich.')).toBeVisible();
});

test('leaving without a connection frees the seat once the line is back', async ({ page }) => {
  const line = await weakLine(page);
  await sitDown(page, 'leaving');
  line.sends = false;
  await page.clock.fastForward(8000);
  await page.clock.fastForward(5000);
  await page.getByRole('button', { name: 'Punkte und Regeln' }).click();
  await page.getByRole('button', { name: 'Tisch verlassen' }).click();
  await page
    .getByRole('dialog', { name: 'Tisch verlassen' })
    .getByRole('button', { name: 'Tisch verlassen' })
    .click();
  await expect(notice(page)).toHaveText(/vorgemerkt/);

  line.sends = true;
  await page.clock.fastForward(10_000);
  await expect(page.getByRole('button', { name: 'Tisch eröffnen' })).toBeVisible();
});

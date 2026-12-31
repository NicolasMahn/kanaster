import { expect, type Locator } from '@playwright/test';
import { REACTIONS } from '../src/shared/protocol';
import { button, dock, hand, hint, joinAs, sitDown, tap } from './pages';
import { BROWSERS } from './tables';
import { test } from './test';

const ON_ITS_SIDE = { width: 740, height: 360 };
const SMALL_ON_ITS_SIDE = { width: 568, height: 320 };

const boxes = (locator: Locator) =>
  locator.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().toJSON() as DOMRect),
  );
const overlap = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('friends meet at a table by link and keep their seats after a reload', async ({
  page,
  openFriend,
}) => {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill('Nicolas');
  await page.getByRole('button', { name: 'Tisch eröffnen' }).click();
  await expect(page.getByText('Nicolas (du)')).toBeVisible();

  const friend = await joinAs('Ben', page, openFriend);
  await expect(page.getByText('Ben')).toBeVisible();

  // Ben moves to the other free seat, which makes them partners.
  await friend.getByRole('button', { name: 'Hier sitzen' }).first().click();
  await expect(friend.getByText('Ben (du)')).toBeVisible();

  await friend.getByRole('radio', { name: 'Schwer' }).click();
  await expect(page.getByRole('radio', { name: 'Schwer' })).toBeChecked();
  await page.getByRole('button', { name: 'Mit 2 Bots starten' }).click();
  for (const player of [page, friend]) {
    await expect(dock(player)).toBeVisible();
    await expect(hand(player)).not.toHaveCount(0);
  }
  await friend.reload();
  await expect(dock(friend)).toBeVisible();

  await friend.close();
  await page.getByRole('button', { name: 'Bot spielen lassen' }).click();
  await expect(page.getByText('Ben ist nicht verbunden.')).toBeHidden();
});

for (const canShare of [true, false]) {
  test(`the lobby lets you invite friends (share dialog: ${canShare})`, async ({ page }) => {
    // Neither the dialog nor the clipboard of the device can be read in every browser.
    await page.addInitScript((canShare) => {
      const keep = (text: string) => {
        document.documentElement.dataset.invitation = text;
        return Promise.resolve();
      };
      Object.defineProperty(navigator, 'share', {
        value: canShare ? ({ url = '' }: ShareData) => keep(url) : undefined,
      });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: keep } });
    }, canShare);
    await page.goto('/');
    await page.getByLabel('Dein Name').fill('Nicolas');
    await page.getByRole('button', { name: 'Tisch eröffnen' }).click();

    await page.getByRole('button', { name: 'Link verschicken' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-invitation', page.url());
    await expect(page.getByRole('button', { name: 'Link kopiert' })).toBeVisible({
      visible: !canShare,
    });
  });
}

test('a link to a table that is gone leads to a new one', async ({ page }) => {
  await page.goto(`/${BROWSERS.chromium}ZZZZ`);
  await expect(page.getByText('gibt es nicht mehr.')).toBeVisible();
  await page.getByRole('button', { name: 'Eigenen Tisch eröffnen' }).click();
  await expect(page.getByRole('button', { name: 'Tisch eröffnen', exact: true })).toBeVisible();
});

test('the rules can be read at the table', async ({ page }) => {
  await sitDown(page, 'opening');
  await page.getByRole('button', { name: 'Punkte und Regeln' }).click();
  await page.getByRole('button', { name: 'Regeln', exact: true }).click();
  const rules = page.getByRole('dialog', { name: 'Regeln', exact: true });
  await expect(rules).toContainText('Sieben gleiche sind ein Kanaster.');
});

test('the first melds need 50 points, and the table says how many are missing', async ({
  page,
}) => {
  await sitDown(page, 'opening');
  await button(page, 'Karte ziehen').click();
  await expect(hint(page)).toHaveText('Leg aus oder wirf eine Karte ab.');

  await tap(page, /König$/, 3);
  await expect(hint(page)).toHaveText('30 von 50 Punkten für die erste Auslage');
  await expect(button(page, 'Auslegen')).toBeDisabled();

  await tap(page, /(Kreuz|Karo|Pik|Herz) 2$/);
  await expect(hint(page)).toHaveText('4× K, 50 Punkte');
  await button(page, 'Auslegen').click();
  await expect(page.getByLabel('4 mal König, davon 1 Joker')).toBeVisible();

  await tap(page, / 4$/);
  await button(page, 'Abwerfen').click();
  await expect(hint(page)).toHaveText('Erna ist dran');
});

test('one tap on the pile shows what it costs, the second takes it', async ({ page }) => {
  await sitDown(page, 'pile');
  await page.getByRole('button', { name: /^Stapel mit 3 Karten/ }).click();
  await expect(hint(page)).toHaveText('3× 8 + 3× A, 90 Punkte');
  await button(page, 'Stapel nehmen').click();
  await expect(page.getByLabel('3 mal 8')).toBeVisible();
  await expect(page.getByLabel('3 mal Ass')).toBeVisible();
  await expect(hand(page).and(page.getByLabel(/Dame$/))).toBeVisible();
});

test('everybody sees how many cards the others hold and what each team has laid', async ({
  page,
}) => {
  await sitDown(page, 'hands');
  const held = page.getByRole('listitem').filter({ hasText: 'Otto' });
  await expect(held.getByLabel('4 Karten')).toBeVisible();
  const theirs = page.getByRole('region', { name: 'Ausgelegt von Erna & Otto' });
  await expect(theirs.getByLabel('4 mal König, davon 1 Joker')).toBeVisible();
  await expect(theirs.getByLabel('7 mal 8, reiner Kanaster')).toContainText('500');
  const ours = page.getByRole('region', { name: 'Ausgelegt von Nicolas & Ben' });
  await expect(ours.getByText('noch nichts ausgelegt')).toBeVisible();
});

test('a blocked pile cannot be taken with a joker', async ({ page }) => {
  await sitDown(page, 'blocked');
  await expect(hint(page)).toHaveText('Du bist dran. Der Stapel ist blockiert.');
  await tap(page, /Dame$/);
  await tap(page, / 2$/);
  await expect(hint(page)).toHaveText(
    'Der Stapel ist blockiert. Du brauchst zwei gleiche echte Karten.',
  );
  await expect(button(page, 'Stapel nehmen')).toBeDisabled();
});

test('tapping a meld says where the joker goes', async ({ page }) => {
  await sitDown(page, 'joker');
  await button(page, 'Karte ziehen').click();
  await tap(page, / 2$/);
  await page.getByLabel('3 mal König').click();
  await expect(page.getByLabel('4 mal König, davon 1 Joker')).toBeVisible();
  await expect(page.getByLabel('3 mal Dame')).toBeVisible();
});

test('two players react to each other, whoever has the turn', async ({ page, openFriend }) => {
  await sitDown(page, 'reactions');
  const friend = await joinAs('Mia', page, openFriend);
  await expect(hint(friend)).toHaveText('Nicolas ist dran');

  await button(friend, 'Reagieren').click();
  await button(friend, 'Haha!').click();
  const seat = page.getByRole('listitem').filter({ hasText: 'Mia' });
  await expect(seat.getByLabel('Mia: Haha!')).toBeVisible();
  // It covers neither the number of cards, nor the name, nor the melds below.
  const drawing = await seat.getByLabel('Mia: Haha!').boundingBox();
  const count = await seat.getByLabel(/^\d+ Karten$/).boundingBox();
  expect(drawing && count && drawing.y + drawing.height <= count.y).toBe(true);
  await expect(button(friend, 'Gesendet: Haha!')).toBeDisabled();
  await expect(button(friend, 'Stark!')).toBeHidden();

  // A card stays selected while its owner answers.
  await tap(page, / 4$/);
  await button(page, 'Reagieren').click();
  await button(page, 'Grrr!').click();
  await expect(friend.getByRole('listitem').getByLabel('Nicolas: Grrr!')).toBeVisible();
  await expect(hand(page)).toHaveCount(4);
  await expect(button(page, 'Karte ziehen')).toBeEnabled();

  await expect(page.getByLabel('Mia: Haha!')).toBeHidden();
  await expect(button(friend, 'Reagieren')).toBeEnabled();

  // On its side the phone has the buttons right below, and a tap there has to draw.
  await friend.setViewportSize(ON_ITS_SIDE);
  const toggle = await button(friend, 'Reagieren').boundingBox();
  const draw = await button(friend, 'Karte ziehen').boundingBox();
  expect(toggle && draw && toggle.y + toggle.height <= draw.y).toBe(true);
});

test('large reactions from everybody cover nothing and move nothing', async ({ page }) => {
  let react = () => {};
  await page.routeWebSocket(/\/live$/, (socket) => {
    socket.connectToServer();
    react = () => {
      for (const seat of [1, 2, 3, 4, 5]) {
        socket.send(JSON.stringify({ type: 'reaction', seat, reaction: 'canasta' }));
      }
    };
  });
  // The numbers bounce when they change, also at the start.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await sitDown(page, 'everybody');
  const counts = page.getByLabel(/^\d+ Karten$/);
  const seats = page.getByRole('listitem').filter({ has: counts });
  const drawings = seats.getByRole('img', { name: /Kanaster!$/ });
  const texts = counts.or(seats.getByText(/^[A-Z]/)).or(page.getByText(/^\S+ & \S+$/));
  const [names, numbers, teams] = [5, 5, 3];
  await expect(counts).toHaveCount(numbers);
  // As large as they get while they bounce.
  await counts.evaluateAll((all) => all.forEach((count) => (count.style.scale = '1.25')));

  for (const [width, height, least] of [
    [320, 568, 44],
    [390, 664, 54],
    [ON_ITS_SIDE.width, ON_ITS_SIDE.height, 54],
    [SMALL_ON_ITS_SIDE.width, SMALL_ON_ITS_SIDE.height, 38],
    [667, 331, 53],
    [1000, 700, 75],
    [1280, 800, 75],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(drawings).toHaveCount(0);
    await expect(texts).toHaveCount(names + numbers + teams);
    for (const name of ['Erna', 'Ben', 'Otto', 'Cleo']) {
      const text = seats.getByText(name, { exact: true });
      const isWhole = await text.evaluate((element) => element.scrollWidth <= element.clientWidth);
      if (width > height) expect(isWhole, `${name} at ${width} pixels`).toBe(true);
    }
    const before = await boxes(texts);
    react();
    await expect(drawings).toHaveCount(5);
    expect(await boxes(texts)).toEqual(before);
    for (const drawing of await boxes(drawings)) {
      expect(drawing.height).toBeGreaterThanOrEqual(least);
      expect(before.filter((text) => overlap(drawing, text))).toEqual([]);
    }
    // Skips the seconds a reaction stays.
    await page.clock.fastForward(5000);
  }
});

test('the reactions close without sending, and leave the result open', async ({ page }) => {
  await page.setViewportSize(SMALL_ON_ITS_SIDE);
  await sitDown(page, 'choices');
  const result = page.getByRole('dialog', { name: 'Ergebnis der Runde' });
  const choices = result.getByRole('group', { name: 'Reaktionen' });
  const toggle = result.getByRole('button', { name: 'Reagieren' });
  await expect(choices).toBeHidden();

  await toggle.click();
  await expect(choices.getByRole('button')).toHaveCount(REACTIONS.length);
  for (const choice of await choices.getByRole('button').all()) {
    await expect(choice).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Escape');
  await expect(choices).toBeHidden();
  await toggle.click();
  await result.getByRole('table').click({ position: { x: 5, y: 5 } });
  await expect(choices).toBeHidden();
  await expect(result).toBeVisible();
  await expect(toggle).toBeEnabled();
});

test('after a round everyone sees the points and the next one begins', async ({
  page,
  openFriend,
}) => {
  // The result is taller than this and opens scrolled down to its button.
  await page.setViewportSize(ON_ITS_SIDE);
  await sitDown(page, 'roundOver');
  const result = page.getByRole('dialog', { name: 'Ergebnis der Runde' });
  await expect(result.getByRole('row', { name: /^Gesamt/ })).toBeVisible();
  // The second one closes a dialog in Chromium, and without the result nobody can go on.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  const friend = await joinAs('Mia', page, openFriend);
  const theirs = friend.getByRole('dialog', { name: 'Ergebnis der Runde' });
  await theirs.getByRole('button', { name: 'Reagieren' }).click();
  await theirs.getByRole('button', { name: 'Kanaster!' }).click();
  await expect(result.getByLabel('Mia: Kanaster!')).toBeInViewport({ ratio: 1 });
  await theirs.getByRole('button', { name: 'Nächste Runde' }).click();

  await result.getByRole('button', { name: 'Nächste Runde' }).click();
  await expect(result).toBeHidden();
  await expect(hand(page)).not.toHaveCount(0);
});

test('the card that ends the round is seen before the result covers it', async ({ page }) => {
  await sitDown(page, 'lastCard');
  await button(page, 'Karte ziehen').click();
  await tap(page, /König$/);
  await page.getByLabel('3 mal König').click();
  await tap(page, /Kreuz 4$/);
  await button(page, 'Abwerfen').click();
  await expect(page.getByLabel('Stapel mit 2 Karten, oben Kreuz 4')).toBeInViewport();
  const result = page.getByRole('dialog', { name: 'Ergebnis der Runde' });
  expect(await result.isVisible()).toBe(false);
  await expect(result).toContainText('Du hast ausgemacht');
});

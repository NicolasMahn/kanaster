import { expect, test, type Page } from '@playwright/test';
import { BROWSERS, TABLES } from './tables';

const dock = (page: Page) => page.getByRole('region', { name: 'Deine Karten' });
/** The cards that are not selected. */
const hand = (page: Page) => dock(page).getByRole('button', { pressed: false });
const hint = (page: Page) => dock(page).getByRole('status');
const button = (page: Page, name: string | RegExp) => dock(page).getByRole('button', { name });

/** Sits down at a prepared table, where the player's token is the table's code. */
async function sitDown(page: Page, name: keyof typeof TABLES) {
  const browser = test.info().project.name as keyof typeof BROWSERS;
  const code = BROWSERS[browser] + TABLES[name];
  await page.addInitScript((key) => localStorage.setItem(`kanaster:table:${key}`, key), code);
  await page.goto(`/${code}`);
  await expect(dock(page)).toBeVisible();
}

/** Cards overlap, so a tap lands on the strip that is visible. */
async function tap(page: Page, card: RegExp, count = 1) {
  for (let taken = 0; taken < count; taken++) {
    await hand(page)
      .and(page.getByLabel(card))
      .first()
      .click({
        position: { x: 8, y: 20 },
      });
  }
}

test('friends meet at a table by link and keep their seats after a reload', async ({
  page,
  browser,
}) => {
  await page.goto('/');
  await page.getByLabel('Dein Name').fill('Nicolas');
  await page.getByRole('button', { name: 'Tisch eröffnen' }).click();
  await expect(page.getByText('Nicolas (du)')).toBeVisible();

  const { viewport, userAgent, hasTouch, isMobile } = test.info().project.use;
  const context = await browser.newContext({ viewport, userAgent, hasTouch, isMobile });
  const friend = await context.newPage();
  await friend.goto(page.url());
  await expect(friend.getByText('Nicolas wartet auf dich.')).toBeVisible();
  await friend.getByLabel('Dein Name').fill('Ben');
  await friend.getByRole('button', { name: 'Mitspielen' }).click();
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

test('after a round everyone sees the points and the next one begins', async ({ page }) => {
  await sitDown(page, 'roundOver');
  const result = page.getByRole('dialog', { name: 'Ergebnis der Runde' });
  await expect(result.getByRole('row', { name: /^Gesamt/ })).toBeVisible();
  await result.getByRole('button', { name: 'Nächste Runde' }).click();
  await expect(result).toBeHidden();
  await expect(hand(page)).not.toHaveCount(0);
});

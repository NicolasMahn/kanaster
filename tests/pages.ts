import { expect, type Page } from '@playwright/test';
import { BROWSERS, TABLES } from './tables';
import { test } from './test';

export const dock = (page: Page) => page.getByRole('region', { name: 'Deine Karten' });
/** The cards that are not selected. */
export const hand = (page: Page) => dock(page).locator('[aria-pressed=false]');
export const hint = (page: Page) => dock(page).getByRole('status');
export const button = (page: Page, name: string | RegExp) =>
  dock(page).getByRole('button', { name });

/** Sits down at a prepared table, where the player's token is the table's code. */
export async function sitDown(page: Page, name: keyof typeof TABLES) {
  const browser = test.info().project.name as keyof typeof BROWSERS;
  const code = BROWSERS[browser] + TABLES[name];
  await page.addInitScript((key) => localStorage.setItem(`kanaster:table:${key}`, key), code);
  await page.goto(`/${code}`);
  await expect(dock(page)).toBeVisible();
}

/** Opens the page of a second person, who takes the seat of the first bot. */
export async function joinAs(
  name: string,
  page: Page,
  openFriend: () => Promise<Page>,
): Promise<Page> {
  const friend = await openFriend();
  await friend.goto(page.url());
  await friend.getByLabel('Dein Name').fill(name);
  await friend.getByRole('button', { name: 'Mitspielen' }).click();
  return friend;
}

/** Cards overlap, so a tap lands on the strip that is visible. */
export async function tap(page: Page, card: RegExp, count = 1) {
  for (let taken = 0; taken < count; taken++) {
    await hand(page)
      .and(page.getByLabel(card))
      .first()
      .click({
        position: { x: 8, y: 20 },
      });
  }
}

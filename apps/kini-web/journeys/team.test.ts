import type pg from 'pg';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultLocale } from '../src/i18n/locales.ts';
import { listening } from '../test/listening.ts';
import { textsIn } from '../test/texts.ts';
import {
  expectWithinBudget,
  fillSignIn,
  forget,
  openDatabase,
  personOf,
  type Speed,
  sendSignIn,
  showing,
  signUp,
  site,
  speedOf,
  watchSpeed,
} from './support.ts';

const t = textsIn(defaultLocale);
const bea = personOf('Bea Sanz', 'bea');
const stranger = personOf('Sam Stranger', 'stranger');
const team = 'Peña del viaje';

let db: pg.Client | undefined;
let browser: Browser | undefined;

function heading(page: Page, name: string) {
  return page.getByRole('heading', { level: 1, name, exact: true });
}

async function openYourTeams(page: Page): Promise<void> {
  await listening(page, () => page.goto(new URL('/teams', site).href));
  await page.getByText(t('teams.emptyTitle')).waitFor();
}

async function makeTeam(page: Page): Promise<void> {
  await page
    .getByRole('main')
    .getByRole('link', { name: t('teams.make') })
    .click();
  await page.getByRole('textbox', { name: t('teamForm.name') }).fill(team);
  await page.getByRole('button', { name: t('teamForm.make') }).click();
  await heading(page, team).waitFor();
  await page.getByText(t('team.you', { name: bea.name })).waitFor();
  await page.getByText(t('team.made', { name: bea.name })).waitFor();
}

async function walkPlaces(page: Page): Promise<void> {
  const places = page.getByRole('navigation', { name: t('nav.label') });
  const walk = [
    [t('nav.stats'), t('nav.stats')],
    [t('nav.account'), t('account.title')],
    [t('nav.round'), t('nav.round')],
    [t('nav.team'), team],
  ] as const;
  for (const [place, title] of walk) {
    await places.getByRole('link', { name: place, exact: true }).click();
    await heading(page, title).waitFor();
  }
}

beforeAll(async () => {
  db = await openDatabase();
  await signUp(db, bea);
  await signUp(db, stranger);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  if (db !== undefined) {
    await forget(db, bea);
    await forget(db, stranger);
    await db.end();
  }
});

describe("a team's journey", () => {
  it('makes a team, which another window shows at once, walks its places and keeps it from anyone else', async () => {
    const inside = await (browser as Browser).newContext({ locale: defaultLocale });
    const outside = await (browser as Browser).newContext({ locale: defaultLocale });
    await inside.addInitScript(watchSpeed);
    const page = await inside.newPage();
    const secondWindow = await inside.newPage();
    const strangers = await outside.newPage();
    const speeds: Record<string, Speed> = {};
    try {
      await showing(page, async () => {
        await page.goto(new URL('/sign-in?next=/teams', site).href);
        await fillSignIn(page, bea);
        await sendSignIn(page);
        await page.getByText(t('teams.emptyTitle')).waitFor();
        await showing(secondWindow, () => openYourTeams(secondWindow));

        await makeTeam(page);
        const address = page.url();
        const listed = secondWindow.getByRole('main').getByRole('link', { name: team });
        await showing(secondWindow, () => listed.waitFor());
        await walkPlaces(page);

        await page.goto(site.href);
        await heading(page, t('nav.round')).waitFor();
        expect(`${page.url()}/team`).toBe(address);
        speeds['/p/[team]'] = await speedOf(page);

        await showing(strangers, async () => {
          await strangers.goto(address);
          await fillSignIn(strangers, stranger);
          await sendSignIn(strangers);
          await strangers.waitForURL(address);
          await heading(strangers, t('notFound.title')).waitFor();
          expect((await strangers.goto(page.url()))?.status()).toBe(404);
        });
      });
    } finally {
      await inside.close();
      await outside.close();
    }

    expectWithinBudget(speeds);
    expect(Object.keys(speeds)).toEqual(['/p/[team]']);
  });
});

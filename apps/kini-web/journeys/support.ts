import { randomBytes } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import pg from 'pg';
import type { Page } from 'playwright';
import { expect } from 'vitest';
import { defaultLocale } from '../src/i18n/locales.ts';
import { textsIn } from '../test/texts.ts';

declare global {
  interface Window {
    speed: Speed;
  }
}

export interface Speed {
  lcp: number;
  cls: number;
  inp: number;
}

export interface Person {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

interface Shift extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
}

interface Interaction extends PerformanceEntry {
  readonly interactionId: number;
}

export const site = new URL(process.env.JOURNEY_URL ?? 'http://kini.localhost');
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgresql://kini_api:local-only@127.0.0.1:5437/kini_api';
const budget: Speed = { lcp: 2500, cls: 0.1, inp: 200 };
const t = textsIn(defaultLocale);

export function personOf(name: string, address: string): Person {
  return {
    name,
    email: `${address}@journeys.example`,
    password: `journeys-${randomBytes(12).toString('base64url')}`,
  };
}

function onThisMachine(url: URL, what: string): void {
  const host = url.hostname;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(host) && !host.endsWith('.localhost')) {
    throw new Error(`The journeys delete accounts, so ${what} has to run on this machine`);
  }
}

async function answers(): Promise<void> {
  const answer = await fetch(site).catch(() => undefined);
  if (!answer?.ok) {
    throw new Error(`Nothing answers at ${site.origin}. Start the containers first: pnpm local:up`);
  }
}

export async function openDatabase(): Promise<pg.Client> {
  onThisMachine(site, 'the site');
  onThisMachine(new URL(databaseUrl), 'the database');
  await answers();
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  return db;
}

export async function forget(db: pg.Client, person: Person): Promise<void> {
  await db.query(
    `DELETE FROM teams USING memberships, users
    WHERE memberships.team_id = teams.id AND memberships.user_id = users.id AND users.email = $1`,
    [person.email]
  );
  await db.query('DELETE FROM users WHERE email = $1', [person.email]);
}

async function waitOut(seconds: string | null): Promise<void> {
  await pause(Number(seconds ?? 10) * 1000);
}

export async function signUp(db: pg.Client, person: Person): Promise<void> {
  await forget(db, person);
  const path = '/api/auth/sign-up/email';
  const send = async () =>
    fetch(new URL(path, site), {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: site.origin },
      body: JSON.stringify(person),
    });
  let answer = await send();
  while (answer.status === 429) {
    await waitOut(answer.headers.get('x-retry-after'));
    answer = await send();
  }
  if (!answer.ok) {
    throw new Error(`${path} answered ${answer.status}`);
  }
  await db.query('UPDATE users SET email_verified = true WHERE email = $1', [person.email]);
}

export async function fillSignIn(page: Page, person: Person): Promise<void> {
  await page.getByRole('textbox', { name: t('signIn.email') }).fill(person.email);
  await page.getByLabel(t('signIn.password')).fill(person.password);
}

export async function sendSignIn(page: Page): Promise<void> {
  const send = async () => {
    const answered = page.waitForResponse((one) => one.url().endsWith('/api/auth/sign-in/email'));
    await page.getByRole('button', { name: t('signIn.submit'), exact: true }).click();
    return answered;
  };
  let answer = await send();
  while (answer.status() === 429) {
    await waitOut(await answer.headerValue('x-retry-after'));
    answer = await send();
  }
}

export function watchSpeed(): void {
  window.speed = { lcp: 0, cls: 0, inp: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.speed.lcp = entry.startTime;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as Shift[]) {
      if (!entry.hadRecentInput) {
        window.speed.cls += entry.value;
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as Interaction[]) {
      if (entry.interactionId > 0) {
        window.speed.inp = Math.max(window.speed.inp, entry.duration);
      }
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
}

export async function speedOf(page: Page): Promise<Speed> {
  return page.evaluate(() => ({ ...window.speed }));
}

export function expectWithinBudget(speeds: Readonly<Record<string, Speed>>): void {
  for (const [path, speed] of Object.entries(speeds)) {
    process.stdout.write(
      `${path}: LCP ${Math.round(speed.lcp)} ms, CLS ${speed.cls.toFixed(3)}, INP ${Math.round(speed.inp)} ms\n`
    );
    expect.soft(speed.lcp, `LCP of ${path} in ms`).toBeLessThanOrEqual(budget.lcp);
    expect.soft(speed.cls, `CLS of ${path}`).toBeLessThanOrEqual(budget.cls);
    expect.soft(speed.inp, `INP of ${path} in ms`).toBeLessThanOrEqual(budget.inp);
  }
}

export async function showing(page: Page, walk: () => Promise<void>): Promise<void> {
  try {
    await walk();
  } catch (error) {
    process.stdout.write(`${page.url()} showed:\n${await page.locator('body').ariaSnapshot()}\n`);
    throw error;
  }
}

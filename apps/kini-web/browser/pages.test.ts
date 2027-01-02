import { type ChildProcess, spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import {
  type AddressInfo,
  createServer as createTcpServer,
  type Server as TcpServer,
} from 'node:net';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  chromium,
  type Locator,
  type Page,
} from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultLocale, type Locale, locales } from '../src/i18n/locales.ts';
import { type Team, teamPath } from '../src/lib/teams.ts';
import { listening } from '../test/listening.ts';
import { otherLocale } from '../test/locale.ts';
import { rondo, rondoMade, rondoMembers, village } from '../test/teams.ts';
import { textsIn } from '../test/texts.ts';

declare global {
  interface Window {
    blockedByPolicy: string[];
    ranWithoutNonce?: boolean;
    titles: string[];
  }
}

const folder = fileURLToPath(new URL('..', import.meta.url));
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const sessionCookie = 'kini.session_token';
const signedInNow = `${sessionCookie}=stand-in; Path=/; HttpOnly`;
const withSecondStep = 'grace@example.com';

const session = {
  user: {
    id: '01938c2e-0000-7000-8000-000000000001',
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    emailVerified: true,
    image: null,
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
  session: {
    id: '01938c2e-0000-7000-8000-000000000002',
    userId: '01938c2e-0000-7000-8000-000000000001',
    expiresAt: '2026-12-02T10:00:00.000Z',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
  },
};

const forMembers = new Map<string, unknown>([
  [`/api/v1/teams/${rondo.id}/members`, { items: rondoMembers }],
  [`/api/v1/teams/${rondo.id}/activities`, { items: [rondoMade] }],
  [`/api/v1/teams/${village.id}/members`, { items: rondoMembers.slice(0, 1) }],
  [`/api/v1/teams/${village.id}/activities`, { items: [rondoMade] }],
]);

type Visitor = 'nobody' | 'newcomer' | 'person';

interface Visit {
  readonly path: string;
  readonly as: Visitor;
  readonly status: number;
}

const visits: readonly Visit[] = [
  { path: '/', as: 'nobody', status: 200 },
  { path: '/sign-in', as: 'nobody', status: 200 },
  { path: '/sign-up', as: 'nobody', status: 200 },
  { path: '/two-factor', as: 'nobody', status: 200 },
  { path: '/forgot-password', as: 'nobody', status: 200 },
  { path: '/reset-password?token=stand-in', as: 'nobody', status: 200 },
  { path: '/reset-password?error=INVALID_TOKEN', as: 'nobody', status: 200 },
  { path: '/account', as: 'newcomer', status: 200 },
  { path: '/account', as: 'person', status: 200 },
  { path: '/teams', as: 'newcomer', status: 200 },
  { path: '/teams', as: 'person', status: 200 },
  { path: '/teams/new', as: 'newcomer', status: 200 },
  { path: '/teams/new', as: 'person', status: 200 },
  { path: teamPath(rondo.shortId), as: 'person', status: 200 },
  { path: teamPath(rondo.shortId, '/team'), as: 'person', status: 200 },
  { path: teamPath(rondo.shortId, '/stats'), as: 'person', status: 200 },
  { path: teamPath(rondo.shortId), as: 'newcomer', status: 404 },
  { path: '/no-such-page', as: 'nobody', status: 404 },
  { path: '/no-such-page', as: 'person', status: 404 },
];

const schemes = ['light', 'dark'] as const;

const cameFor = '/account?from=email';

function addressIn(locale: Locale, path: string): string {
  if (locale === defaultLocale) {
    return path;
  }
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

const sessions = { refused: false };
const lists = { refused: false };
const resetLink = { opens: '' };
const streams = new Set<ServerResponse>();
const live = { changedAt: 0 };
const asked: { readonly path: string; readonly cookies: string }[] = [];
let teams: readonly Team[] = [rondo, village];

let api: Server;
let app: ChildProcess;
let output = '';
let base = '';
let browser: Browser;

function announce(id: string): void {
  const change = { channel: `person:${session.user.id}`, changes: [{ type: 'team.created', id }] };
  for (const stream of streams) {
    stream.write(`event: change\ndata: ${JSON.stringify(change)}\n\n`);
  }
}

function closeStreams(): void {
  for (const stream of streams) {
    stream.end();
  }
}

function answer(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

function openStream(response: ServerResponse, drawnAt: string | null, stays: boolean): void {
  response.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
  });
  response.write(': ready\n\n');
  if (!stays) {
    response.end();
    return;
  }
  streams.add(response);
  response.on('close', () => streams.delete(response));
  if (drawnAt !== null && Number(drawnAt) <= live.changedAt) {
    response.write('event: resync\ndata: {}\n\n');
  }
}

async function makeTeam(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { name } = JSON.parse(await text(request));
  const team = { ...village, name };
  teams = [team, ...teams];
  answer(response, team, 201);
}

async function signIn(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { email, callbackURL: url } = JSON.parse(await text(request));
  if (email === withSecondStep) {
    answer(response, { twoFactorRedirect: true, twoFactorMethods: ['totp'] });
    return;
  }
  response.setHeader('set-cookie', signedInNow);
  answer(response, { redirect: url !== undefined, url, token: 'stand-in', user: session.user });
}

async function sendResetLink(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const { redirectTo } = JSON.parse(await text(request));
  resetLink.opens = redirectTo;
  answer(response, { status: true, message: 'The same for every address' });
}

function standInApi(): Server {
  return createServer((request, response) => {
    const { pathname: path, searchParams } = new URL(request.url ?? '/', 'http://stand-in');
    const cookies = request.headers.cookie ?? '';
    asked.push({ path, cookies });
    const signedIn = cookies.includes(`${sessionCookie}=`);
    const newcomer = cookies.includes(`${sessionCookie}=newcomer`);
    if (path === '/api/auth/get-session') {
      answer(response, signedIn ? session : null, sessions.refused ? 500 : 200);
    } else if (path === '/api/auth/sign-in/email' && request.method === 'POST') {
      void signIn(request, response);
    } else if (path === '/api/auth/two-factor/verify-totp' && request.method === 'POST') {
      response.setHeader('set-cookie', signedInNow);
      answer(response, { token: 'stand-in', user: session.user });
    } else if (path === '/api/auth/request-password-reset' && request.method === 'POST') {
      void sendResetLink(request, response);
    } else if (path === '/api/auth/reset-password' && request.method === 'POST') {
      answer(response, { status: true });
    } else if (path === '/api/auth/sign-out' && request.method === 'POST') {
      response.setHeader('set-cookie', `${sessionCookie}=; Path=/; Max-Age=0; HttpOnly`);
      answer(response, { success: true });
    } else if (path === '/health') {
      answer(response, { status: 'ok' });
    } else if (path === '/api/v1/live' && signedIn) {
      openStream(response, searchParams.get('drawnAt'), cookies.includes('-who-stays'));
    } else if (path === '/api/v1/teams' && request.method === 'POST' && signedIn) {
      void makeTeam(request, response);
    } else if (path === '/api/v1/teams' && signedIn) {
      answer(response, { items: newcomer ? [] : teams }, lists.refused ? 503 : 200);
    } else if (forMembers.has(path) && signedIn && !newcomer) {
      answer(response, forMembers.get(path));
    } else if (path.startsWith('/api/v1/') && !signedIn) {
      answer(response, { title: 'Unauthorized', code: 'auth.unauthenticated' }, 401);
    } else {
      answer(response, { title: 'Not found' }, 404);
    }
  });
}

function listenOn(server: TcpServer, port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    server.once('error', () => resolve(false));
    server.listen(port, host, () => resolve(true));
  });
}

async function freePort(): Promise<number> {
  const found = await lookup('localhost', { all: true });
  const [first = 'localhost', ...others] = [...new Set(found.map((entry) => entry.address))];
  for (let tries = 0; tries < 100; tries += 1) {
    const probe = createTcpServer();
    await listenOn(probe, 0, first);
    const { port } = probe.address() as AddressInfo;
    const checks = others.map((host) => ({ host, server: createTcpServer() }));
    const free = await Promise.all(checks.map(({ host, server }) => listenOn(server, port, host)));
    await Promise.all(
      [probe, ...checks.map(({ server }) => server)].map(
        (server) => new Promise((resolve) => server.close(resolve))
      )
    );
    if (free.every(Boolean)) {
      return port;
    }
  }
  throw new Error('no port was free on every address of localhost');
}

async function ready(seconds: number): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    const up = await fetch(`${base}/health`).then(
      (response) => response.ok,
      () => false
    );
    if (up) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`the web app did not get ready:\n${output}`);
}

beforeAll(async () => {
  if (!existsSync(join(folder, '.next', 'BUILD_ID'))) {
    throw new Error('run pnpm build first');
  }
  api = standInApi();
  await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
  const port = await freePort();
  base = `http://localhost:${port}`;
  app = spawn(process.execPath, [next, 'start', '-p', String(port), '-H', 'localhost'], {
    cwd: folder,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      OTEL_SERVICE_NAME: 'kini-web',
      LOG_LEVEL: 'warn',
      APP_URL: base,
      API_URL: `http://127.0.0.1:${(api.address() as AddressInfo).port}`,
      RUM_URL: '/rum',
      OTEL_RESOURCE_ATTRIBUTES: 'deployment.environment.name=test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  app.stdout?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  app.stderr?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  await ready(30);
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  app?.kill('SIGKILL');
  await new Promise((resolve) => api?.close(resolve));
});

async function watchedContext(options: BrowserContextOptions = {}): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  await context.route(`${base}/rum`, (route) => route.fulfill({ status: 204 }));
  await context.addInitScript(() => {
    window.blockedByPolicy = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.blockedByPolicy.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return context;
}

const cases = visits.flatMap((visit) =>
  locales.flatMap((locale) => schemes.map((scheme) => ({ ...visit, locale, scheme })))
);

describe('every page', () => {
  it.concurrent.for(cases)(
    '$path as $as in $locale and $scheme has no axe finding and breaks no rule of the policy',
    async ({ path, as, status, locale, scheme }, { expect }) => {
      const context = await watchedContext({ locale, colorScheme: scheme });
      if (as !== 'nobody') {
        await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
      }
      const page = await context.newPage();
      const errors: string[] = [];
      const ownStatus = `the server responded with a status of ${status}`;
      page.on('console', (message) => {
        if (message.type() === 'error' && !(status !== 200 && message.text().includes(ownStatus))) {
          errors.push(message.text());
        }
      });
      page.on('pageerror', (error) => errors.push(error.message));

      try {
        const response = await page.goto(`${base}${addressIn(locale, path)}`, {
          waitUntil: 'networkidle',
        });

        expect(response?.status()).toBe(status);
        expect(page.url()).toBe(`${base}${addressIn(locale, path)}`);
        if (status === 200) {
          const { pathname } = new URL(path, base);
          expect(response?.headers().link).toContain(
            `<${base}${addressIn(otherLocale, pathname)}>; rel="alternate"; hreflang="${otherLocale}"`
          );
          expect(response?.headers().link).toContain(
            `<${base}${pathname}>; rel="alternate"; hreflang="x-default"`
          );
        }
        expect(response?.headers()['content-security-policy']).toMatch(
          /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/
        );
        expect(await page.getAttribute('html', 'lang')).toBe(locale);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
          )
        ).toEqual([]);
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );
});

function titleOf(locale: Locale, page: string): string {
  const t = textsIn(locale);
  return t('app.pageTitle', { page, product: t('app.name') });
}

function selectorIn(locale: Locale): string {
  const t = textsIn(locale);
  return `${t('language.label')} ${t(`language.${locale}`)}`;
}

async function firstTitles(path: string, as: Visitor): Promise<string[]> {
  const response = await fetch(`${base}${path}`, {
    headers: as === 'nobody' ? {} : { cookie: `${sessionCookie}=${as}` },
  });
  const [head = ''] = (await response.text()).split('</head>');
  return [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, title]) => title ?? '');
}

async function watchTitles(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.titles = [document.title];
    new MutationObserver(() => {
      if (document.title !== window.titles.at(-1)) {
        window.titles.push(document.title);
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

describe('the title of a page', () => {
  it.each(locales)('stands once in the first HTML, and no two are alike, in %s', async (locale) => {
    const found = await Promise.all(
      visits.map(async ({ path, as, status }) => ({
        page: new URL(path, base).pathname,
        status,
        titles: await firstTitles(addressIn(locale, path), as),
      }))
    );

    const name = textsIn(locale)('app.name');
    const says = ({ page, titles }: (typeof found)[number]) => `${page}: ${titles.join(' + ')}`;
    expect(
      found
        .filter(
          ({ titles: [title = ''], titles }) =>
            titles.length !== 1 || title === name || !title.includes(name)
        )
        .map(says)
    ).toEqual([]);
    const pages = found.filter(({ status }) => status === 200);
    expect(
      pages
        .filter(({ page, titles: [title] }) =>
          pages.some((other) => other.page !== page && other.titles[0] === title)
        )
        .map(says)
    ).toEqual([]);
  });

  it('follows each move by a link, and a screen reader hears it', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const heard = page.locator('#__next-route-announcer__');
    const main = page.getByRole('main');
    const hears = async (title: string) => {
      await heard.getByText(titleOf(defaultLocale, title), { exact: true }).waitFor();
      expect(await page.title()).toBe(titleOf(defaultLocale, title));
    };
    try {
      await page.goto(`${base}/teams`, { waitUntil: 'networkidle' });
      expect(await heard.textContent()).toBe('');

      await main.getByRole('link', { name: rondo.name }).click();
      await hears(`${t('nav.round')} · ${rondo.name}`);

      await page.getByRole('link', { name: t('nav.team'), exact: true }).click();
      await hears(`${t('nav.team')} · ${rondo.name}`);

      await page.getByRole('link', { name: t('nav.account'), exact: true }).click();
      await hears(t('account.title'));
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('asks the API for nothing of a team before somebody opens it', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'looks-ahead', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const ofOneTeam = () =>
      asked
        .filter(({ cookies }) => cookies.includes(`${sessionCookie}=looks-ahead`))
        .map(({ path }) => path)
        .filter((path) => path.startsWith('/api/v1/teams/'));
    try {
      await page.goto(`${base}${teamPath(rondo.shortId)}`, { waitUntil: 'networkidle' });
      expect(ofOneTeam()).toEqual([]);

      await page.getByRole('link', { name: t('nav.team'), exact: true }).click();
      await page.waitForURL(`${base}${teamPath(rondo.shortId, '/team')}`);
      expect(ofOneTeam()).not.toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the front page', () => {
  it.each(
    locales.flatMap((locale) => [
      { locale, as: 'person', opens: teamPath(rondo.shortId), what: 'their team' },
      { locale, as: 'newcomer', opens: '/teams', what: 'the way to a first one' },
    ])
  )('sends someone who is signed in to $what in $locale', async ({ locale, as, opens }) => {
    const context = await watchedContext({ locale });
    await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}${addressIn(locale, '/')}`, { waitUntil: 'networkidle' });

      expect(page.url()).toBe(`${base}${addressIn(locale, opens)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

function tooWideOn(page: Page): Promise<(string | null)[]> {
  return page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.ds-button')]
      .filter((element) => element.scrollWidth > element.clientWidth)
      .map((element) => (element === document.documentElement ? 'the page' : element.textContent))
  );
}

const readPages = visits
  .filter(({ status }) => status === 200)
  .flatMap(({ path, as }) => locales.map((locale) => ({ path, as, locale })));

describe('the narrowest phone', () => {
  it.concurrent.for(readPages)(
    'shows $path whole as $as in $locale',
    async ({ path, as, locale }, { expect }) => {
      const context = await watchedContext({ locale, viewport: { width: 320, height: 640 } });
      if (as !== 'nobody') {
        await context.addCookies([{ name: sessionCookie, value: as, url: base }]);
      }
      const page = await context.newPage();
      try {
        await page.goto(`${base}${addressIn(locale, path)}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        expect(await tooWideOn(page)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );
});

describe('a page that could not load', () => {
  it.each([
    {
      path: '/sign-in',
      opens: teamPath(rondo.shortId),
      title: 'nav.round',
      of: ` · ${rondo.name}`,
    },
    { path: '/account', opens: '/account', title: 'account.title', of: '' },
  ] as const)('says so at $path, and loads on a new try', async ({ path, opens, title, of }) => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    sessions.refused = true;
    try {
      const response = await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });

      expect(response?.status()).toBe(500);
      await page.getByRole('heading', { level: 1, name: t('failure.title') }).waitFor();
      expect(await page.title()).toBe(titleOf(defaultLocale, t('failure.title')));
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((violation) => violation.id)).toEqual([]);

      sessions.refused = false;
      await page.getByRole('button', { name: t('failure.retry') }).click();

      await page.getByRole('heading', { level: 1, name: t(title) }).waitFor();
      expect(page.url()).toBe(`${base}${opens}`);
      expect(await page.title()).toBe(titleOf(defaultLocale, `${t(title)}${of}`));
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      sessions.refused = false;
      await context.close();
    }
  });

  it('says so at the start while the teams cannot be read, and opens the last one on a new try', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([
      { name: sessionCookie, value: 'person', url: base },
      { name: 'kini.last-team', value: village.shortId, url: base },
    ]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    lists.refused = true;
    try {
      const response = await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      expect(response?.status()).toBe(500);
      await page.getByRole('heading', { level: 1, name: t('failure.title') }).waitFor();

      lists.refused = false;
      await page.getByRole('button', { name: t('failure.retry') }).click();

      await page.waitForURL(`${base}${teamPath(village.shortId)}`);
      await page.getByRole('heading', { level: 1, name: t('nav.round') }).waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      lists.refused = false;
      await context.close();
    }
  });

  it('stays when the network drops during that try, and loads by itself once it is back', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const failed = page.getByRole('heading', { level: 1, name: t('failure.title') });
    const dropped = Promise.withResolvers<void>();
    sessions.refused = true;
    try {
      await page.goto(`${base}/account`, { waitUntil: 'networkidle' });
      await failed.waitFor();
      await page.route(
        ({ pathname }) => pathname === '/account',
        async (route) => {
          await context.setOffline(true);
          await route.abort('internetdisconnected');
          dropped.resolve();
        },
        { times: 1 }
      );

      sessions.refused = false;
      await page.getByRole('button', { name: t('failure.retry') }).click();
      await dropped.promise;
      await page.waitForTimeout(1_000);

      expect(page.url()).toBe(`${base}/account`);
      expect(await failed.isVisible()).toBe(true);

      await context.setOffline(false);
      const loaded = page.getByRole('heading', { level: 1, name: t('account.title') });
      await loaded.waitFor({ timeout: 10_000 });
    } finally {
      sessions.refused = false;
      await context.close();
    }
  });
});

async function hold(page: Page, what: string | RegExp): Promise<() => void> {
  const arrival = Promise.withResolvers<void>();
  await page.route(what, async (route) => {
    await arrival.promise;
    await route.continue();
  });
  return arrival.resolve;
}

async function holdScripts(page: Page): Promise<() => void> {
  return hold(page, '**/_next/static/**/*.js');
}

function fieldsOf(form: Locator): Promise<(string | boolean)[]> {
  return form
    .locator('input, textarea')
    .evaluateAll((fields: HTMLInputElement[]) =>
      fields.map(({ type, checked, value }) => (type === 'checkbox' ? checked : value))
    );
}

const early = { email: 'early@example.com', text: 'typed before the page was ready' } as const;

const earlyForms = [
  {
    path: `/sign-in?next=${cameFor}`,
    signedIn: false,
    button: 'signIn.submit',
    asks: '/api/auth/sign-in/email',
    sends: { email: early.email, password: early.text },
    says: 'signIn.failed',
  },
  {
    path: `/sign-up?next=${cameFor}`,
    signedIn: false,
    button: 'signUp.submit',
    asks: '/api/auth/sign-up/email',
    sends: { name: early.text, email: early.email, password: early.text },
    says: 'signUp.failed',
  },
  {
    path: `/two-factor?next=${cameFor}`,
    signedIn: false,
    button: 'twoFactor.submit',
    asks: '/api/auth/two-factor/verify-backup-code',
    sends: { code: early.text, trustDevice: true },
    says: 'twoFactor.failed',
  },
  {
    path: `/forgot-password?next=${cameFor}`,
    signedIn: false,
    button: 'forgotPassword.submit',
    asks: '/api/auth/request-password-reset',
    sends: { email: early.email },
    says: 'forgotPassword.failed',
  },
  {
    path: `/reset-password?token=stand-in&next=${cameFor}`,
    signedIn: false,
    button: 'resetPassword.submit',
    asks: '/api/auth/reset-password',
    sends: { newPassword: early.text, token: 'stand-in' },
    says: 'resetPassword.failed',
  },
  {
    path: '/account',
    signedIn: true,
    button: 'account.addPasskey',
    asks: '/api/auth/passkey/generate-register-options',
    sends: { name: early.text },
    says: 'account.passkeyFailed',
  },
  {
    path: '/account',
    signedIn: true,
    button: 'account.turnOn',
    asks: '/api/auth/two-factor/enable',
    sends: { password: early.text },
    says: 'account.turnOnFailed',
  },
  {
    path: '/teams/new',
    signedIn: true,
    button: 'teamForm.make',
    asks: '/api/v1/teams',
    sends: { name: early.text },
    says: 'teamForm.failed',
  },
] as const;

describe('a form sent before the scripts of its page have arrived', () => {
  it.each(earlyForms.flatMap((form) => locales.map((locale) => ({ ...form, locale }))))(
    'waits for them, goes once with what was typed, and keeps it, at $path in $locale with $button',
    async ({ path, signedIn, button, asks, sends, says, locale }) => {
      const context = await watchedContext({ locale });
      if (signedIn) {
        await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
      }
      const page = await context.newPage();
      const letScriptsIn = await holdScripts(page);
      const sent: unknown[] = [];
      await page.route(
        ({ pathname }) => pathname === asks,
        async (route) => {
          const request = route.request();
          const { searchParams } = new URL(request.url());
          sent.push(request.postDataJSON() ?? Object.fromEntries(searchParams));
          await route.fulfill({ status: 500, json: { code: 'server.error' } });
        }
      );
      const t = textsIn(locale);
      const address = `${base}${addressIn(locale, path)}`;
      try {
        await page.goto(address, { waitUntil: 'commit' });
        const send = page.getByRole('button', { name: t(button), exact: true });
        await send.waitFor();
        const form = page.locator('form').filter({ has: send });
        for (const field of await form.locator('input:not([type="checkbox"]), textarea').all()) {
          const type = await field.getAttribute('type');
          await field.fill(type === 'email' ? early.email : early.text);
        }
        for (const box of await form.getByRole('checkbox').all()) {
          await box.check();
        }
        const typed = await fieldsOf(form);
        await send.click();
        await send.click();
        expect(page.url()).toBe(address);
        expect(sent).toEqual([]);

        letScriptsIn();
        await page.getByRole('alert').getByText(t(says)).waitFor({ timeout: 10_000 });

        expect(sent).toEqual([expect.objectContaining(sends)]);
        expect(await fieldsOf(form)).toEqual(typed);
        expect(page.url()).toBe(address);
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );
});

describe('the policy', () => {
  it('refuses a script that carries no nonce, and reports it', async () => {
    const context = await watchedContext();
    const page = await context.newPage();
    await page.route(`${base}/`, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        '</head>',
        '<script>window.ranWithoutNonce = true;</script></head>'
      );
      await route.fulfill({ response, body });
    });
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      expect(await page.evaluate(() => window.ranWithoutNonce)).toBeUndefined();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual(['script-src-elem inline']);
    } finally {
      await context.close();
    }
  });
});

describe('the logo', () => {
  it('shows in the top bar, is named in the head, and every file of it is served', async () => {
    const context = await watchedContext({ locale: defaultLocale, colorScheme: 'light' });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      const t = textsIn(defaultLocale);
      const logo = page.getByRole('link', { name: t('app.home') }).locator('img');
      expect(
        await logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)
      ).toBe(true);
      expect(await logo.getAttribute('alt')).toBe('');
      const head = await page.evaluate(() => ({
        icons: [...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(
          (link) => ({
            rel: link.getAttribute('rel'),
            type: link.getAttribute('type'),
            sizes: link.getAttribute('sizes'),
            href: link.getAttribute('href') ?? '',
          })
        ),
        picture: document.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? '',
      }));
      expect(head.icons.map(({ rel, type, sizes }) => `${rel} ${type} ${sizes}`)).toEqual([
        'icon image/x-icon 48x48',
        'icon image/svg+xml any',
        'apple-touch-icon image/png 180x180',
      ]);
      expect(head.picture.startsWith(`${base}/opengraph-image.png?`)).toBe(true);
      const files = [
        ...head.icons.map(({ href, type }) => [href, type ?? ''] as const),
        [head.picture, 'image/png'] as const,
        ['/logo/email.png', 'image/png'] as const,
      ];
      for (const [href, type] of files) {
        const response = await fetch(new URL(href, base));
        expect(`${href} ${response.status} ${response.headers.get('content-type')}`).toBe(
          `${href} 200 ${type}`
        );
      }
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

const arrivals = [
  { search: '', opens: teamPath(rondo.shortId) },
  { search: `?next=${cameFor}`, opens: cameFor },
  { search: '?next=/\\evil.example', opens: teamPath(rondo.shortId) },
  { search: `?next=${cameFor}&next=/sign-up`, opens: teamPath(rondo.shortId) },
].flatMap((arrival) => locales.map((locale) => ({ ...arrival, locale })));

async function sendSignIn(page: Page, locale: Locale, email: string) {
  const t = textsIn(locale);
  await page.getByRole('textbox', { name: t('signIn.email') }).fill(email);
  await page.getByLabel(t('signIn.password')).fill('correct horse battery staple');
  await page.getByRole('button', { name: t('signIn.submit'), exact: true }).click();
}

describe('signing in', () => {
  it.each(arrivals)(
    'at /sign-in$search in $locale opens $opens',
    async ({ search, opens, locale }) => {
      const context = await watchedContext({ locale });
      const page = await context.newPage();
      try {
        const address = `${base}${addressIn(locale, '/sign-in')}${search}`;
        const response = await page.goto(address, { waitUntil: 'networkidle' });
        expect(response?.status()).toBe(200);

        await sendSignIn(page, locale, session.user.email);

        await page.waitForURL(`${base}${addressIn(locale, opens)}`, { timeout: 10_000 });
        expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
      } finally {
        await context.close();
      }
    }
  );

  it.each(locales)('keeps a press made before the scripts arrive, in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const letScriptsIn = await holdScripts(page);
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}?next=${cameFor}`, {
        waitUntil: 'commit',
      });
      await sendSignIn(page, locale, session.user.email);
      letScriptsIn();

      await page.waitForURL(`${base}${addressIn(locale, cameFor)}`, { timeout: 10_000 });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it.each(locales)('keeps the page through the second step in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const search = `?next=${encodeURIComponent(cameFor)}`;
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}${search}`, {
        waitUntil: 'networkidle',
      });

      await sendSignIn(page, locale, withSecondStep);
      await page.waitForURL(`${base}${addressIn(locale, '/two-factor')}${search}`);
      const t = textsIn(locale);
      await page.getByRole('textbox', { name: t('twoFactor.code') }).fill('123456');
      await page.getByRole('button', { name: t('twoFactor.submit') }).click();

      await page.waitForURL(`${base}${addressIn(locale, cameFor)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('a forgotten password', () => {
  it.each(locales)('is replaced through the link, on the way to a page, in %s', async (locale) => {
    const context = await watchedContext({ locale });
    const page = await context.newPage();
    const t = textsIn(locale);
    const search = `?next=${encodeURIComponent(cameFor)}`;
    try {
      await page.goto(`${base}${addressIn(locale, '/sign-in')}${search}`, {
        waitUntil: 'networkidle',
      });

      await page.getByRole('link', { name: t('signIn.forgot') }).click();
      await page.waitForURL(`${base}${addressIn(locale, '/forgot-password')}${search}`);
      await page.getByRole('textbox', { name: t('forgotPassword.email') }).fill(session.user.email);
      await page.getByRole('button', { name: t('forgotPassword.submit') }).click();
      await page.getByText(t('forgotPassword.sent')).waitFor();
      expect(resetLink.opens).toBe(`${addressIn(locale, '/reset-password')}${search}`);

      await page.goto(`${base}${resetLink.opens}&token=stand-in`, { waitUntil: 'networkidle' });
      await page.getByLabel(t('resetPassword.password')).fill('a brand new passphrase');
      await page.getByRole('button', { name: t('resetPassword.submit') }).click();
      await page.getByText(t('resetPassword.changed')).waitFor();
      await page.getByRole('link', { name: t('resetPassword.signIn') }).click();
      await page.waitForURL(`${base}${addressIn(locale, '/sign-in')}${search}`);

      await sendSignIn(page, locale, session.user.email);
      await page.waitForURL(`${base}${addressIn(locale, cameFor)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the main navigation', () => {
  it('sits at the bottom of a phone, marks the current place and follows the person', async () => {
    const context = await watchedContext({
      locale: defaultLocale,
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const nav = page.getByRole('navigation', { name: t('nav.label') });
    const current = nav.locator('[aria-current="page"]');
    try {
      await page.goto(`${base}${teamPath(rondo.shortId)}`, { waitUntil: 'networkidle' });

      const box = await nav.boundingBox();
      expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844);
      expect(await current.allTextContents()).toEqual([t('nav.round')]);

      for (const place of ['team', 'stats', 'account'] as const) {
        await nav.getByRole('link', { name: t(`nav.${place}`) }).click();
        await expect
          .poll(() => current.allTextContents(), { timeout: 10_000 })
          .toEqual([t(`nav.${place}`)]);
      }
      expect(page.url()).toBe(`${base}/account`);
      await nav.getByRole('link', { name: t('nav.round') }).click();
      await page.waitForURL(`${base}${teamPath(rondo.shortId)}`);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('comes after the way past the top bar, which the first press of Tab finds', async () => {
    const context = await watchedContext({
      locale: defaultLocale,
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/account`, { waitUntil: 'networkidle' });

      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(
        textsIn(defaultLocale)('app.skipToContent')
      );
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('main');
    } finally {
      await context.close();
    }
  });
});

const aDay = 24 * 60 * 60 * 1000;

async function lastTeamIn(context: BrowserContext) {
  return (await context.cookies()).find(({ name }) => name === 'kini.last-team');
}

describe('the team switcher', () => {
  it('moves a phone to another team, which the start page opens from then on, under the policy', async () => {
    const context = await watchedContext({
      locale: defaultLocale,
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const switcher = (team: Team) =>
      page.getByRole('button', { name: `${t('teams.switch')}: ${team.name}` });
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });
      expect(page.url()).toBe(`${base}${teamPath(rondo.shortId)}`);

      await switcher(rondo).click();
      const sheet = page.getByRole('dialog', { name: t('teams.title') });
      await sheet.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      await sheet.getByRole('link', { name: village.name }).click();
      await switcher(village).waitFor();
      expect(page.url()).toBe(`${base}${teamPath(village.shortId)}`);
      await expect
        .poll(() => lastTeamIn(context), { timeout: 10_000 })
        .toMatchObject({ value: village.shortId, sameSite: 'Lax' });
      const { expires = 0 } = (await lastTeamIn(context)) ?? {};
      expect(Math.round((expires * 1000 - Date.now()) / aDay)).toBe(365);

      await page.goto(`${base}/`, { waitUntil: 'networkidle' });
      expect(page.url()).toBe(`${base}${teamPath(village.shortId)}`);
      await page.goto(`${base}/account`, { waitUntil: 'networkidle' });
      expect(await switcher(village).count()).toBe(1);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('leaves the top bar on one line, and the page whole, whatever the names and the width', async () => {
    const wide = 'W'.repeat(50);
    const members = `/api/v1/teams/${rondo.id}/members`;
    const activities = `/api/v1/teams/${rondo.id}/activities`;
    teams = [{ ...rondo, name: wide }, village];
    forMembers.set(members, { items: rondoMembers.map((member) => ({ ...member, name: wide })) });
    forMembers.set(activities, { items: [{ ...rondoMade, by: wide }] });
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const page = await context.newPage();
    const name = page
      .getByRole('link', { name: textsIn(defaultLocale)('app.home') })
      .getByText('Kini');
    try {
      for (const width of [320, 390, 600, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        for (const path of [teamPath(rondo.shortId, '/team'), '/teams']) {
          await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });

          const middles = await page.locator('.ds-top-bar :is(a, button)').evaluateAll((controls) =>
            controls
              .map((control) => control.getBoundingClientRect())
              .filter((box) => box.width > 0)
              .map((box) => Math.round(box.y + box.height / 2))
          );
          expect(middles).toHaveLength(4);
          expect(new Set(middles).size).toBe(1);
          expect((await page.locator('.ds-top-bar img').boundingBox())?.width).toBe(24);
          expect(await name.isVisible()).toBe(width >= 600);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          ).toBe(true);
        }
      }
    } finally {
      teams = [rondo, village];
      forMembers.set(members, { items: rondoMembers });
      forMembers.set(activities, { items: [rondoMade] });
      await context.close();
    }
  });
});

describe('the top bar with the text of the browser twice as large', () => {
  it.each([390, 320])(
    'keeps the logo, the team and the buttons apart, %i pixels wide',
    async (width) => {
      const context = await watchedContext({
        locale: defaultLocale,
        viewport: { width, height: 844 },
      });
      await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
      const page = await context.newPage();
      try {
        await (await context.newCDPSession(page)).send('Page.setFontSizes', {
          fontSizes: { standard: 32, fixed: 26 },
        });
        await page.goto(`${base}${teamPath(rondo.shortId)}`, { waitUntil: 'networkidle' });
        const bar = page.locator('.ds-top-bar');

        expect((await bar.locator('img').boundingBox())?.width).toBe(24);
        expect((await bar.getByText(rondo.name).boundingBox())?.width).toBeGreaterThan(0);
        const overlaps = await bar.locator(':is(a, button)').evaluateAll((controls) => {
          const boxes = controls.map((control) => control.getBoundingClientRect());
          return boxes.filter((one, place) =>
            boxes
              .slice(place + 1)
              .some(
                (other) =>
                  one.left < other.right &&
                  other.left < one.right &&
                  one.top < other.bottom &&
                  other.top < one.bottom
              )
          ).length;
        });
        expect(overlaps).toBe(0);
      } finally {
        await context.close();
      }
    }
  );
});

describe('the logo in the app', () => {
  it('opens the round of the team in this window, and the start page the team used last', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const here = await context.newPage();
    const there = await context.newPage();
    const t = textsIn(defaultLocale);
    const home = here.getByRole('link', { name: t('app.home') });
    try {
      await here.goto(`${base}${teamPath(rondo.shortId, '/team')}`, { waitUntil: 'networkidle' });
      await there.goto(`${base}${teamPath(village.shortId)}`, { waitUntil: 'networkidle' });
      await expect
        .poll(() => lastTeamIn(context), { timeout: 10_000 })
        .toMatchObject({ value: village.shortId });

      await home.click();
      await here.waitForURL(`${base}${teamPath(rondo.shortId)}`);
      await here.getByRole('heading', { level: 1, name: t('nav.round') }).waitFor();

      await there.goto(`${base}/`, { waitUntil: 'networkidle' });
      expect(there.url()).toBe(`${base}${teamPath(rondo.shortId)}`);
    } finally {
      await context.close();
    }
  });
});

describe('making a team', () => {
  it('opens its page, and puts it in the top bar and in the list that the browser goes back to', async () => {
    teams = [rondo];
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'maker-who-stays', url: base }]);
    const page = await context.newPage();
    const t = textsIn(defaultLocale);
    const main = page.getByRole('main');
    try {
      await listening(page, () => page.goto(`${base}/teams`, { waitUntil: 'load' }));
      await main.getByRole('link', { name: t('teams.make') }).click();
      await main.getByRole('textbox', { name: t('teamForm.name') }).fill(village.name);
      await main.getByRole('button', { name: t('teamForm.make') }).click();

      await main.getByRole('heading', { level: 1, name: village.name }).waitFor();
      expect(page.url()).toBe(`${base}${teamPath(village.shortId, '/team')}`);
      const switcher = `${t('teams.switch')}: ${village.name}`;
      await page.getByRole('button', { name: switcher }).waitFor({ timeout: 10_000 });

      await page.goBack();
      await page.goBack();
      await page.waitForURL(`${base}/teams`);
      await main.getByRole('link', { name: village.name }).waitFor({ timeout: 10_000 });
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      teams = [rondo, village];
      closeStreams();
      await context.close();
    }
  });
});

describe('the form that makes a team', () => {
  const t = textsIn(defaultLocale);

  async function asAMaker(visit: (page: Page, context: BrowserContext) => Promise<void>) {
    teams = [rondo];
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'maker', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/teams/new`, { waitUntil: 'networkidle' });
      await page.getByRole('textbox', { name: t('teamForm.name') }).fill(village.name);
      await visit(page, context);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      teams = [rondo, village];
      await context.close();
    }
  }

  it('makes one, however often somebody presses until its page is there', async () => {
    await asAMaker(async (page) => {
      const path = teamPath(village.shortId, '/team');
      const letThePageIn = await hold(page, new RegExp(path));
      const sent: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/teams') {
          sent.push(request.postDataJSON());
        }
      });
      const make = page.getByRole('button', { name: t('teamForm.make') });
      const answered = page.waitForResponse((response) => response.status() === 201);
      const asksForThePage = page.waitForRequest((request) => request.url().includes(path));

      await make.click();
      await answered;
      await asksForThePage;
      expect(await make.getAttribute('aria-busy')).toBe('true');
      await make.click({ force: true });
      await page.getByRole('textbox', { name: t('teamForm.name') }).press('Enter');
      letThePageIn();

      await page.getByRole('heading', { level: 1, name: village.name }).waitFor();
      expect(sent).toEqual([{ name: village.name }]);
    });
  });

  it('leads to the list, where the new one stands, when its answer got lost', async () => {
    await asAMaker(async (page) => {
      await page.route('**/api/v1/teams', async (route) => {
        await route.fetch();
        await route.abort('connectionreset');
      });

      await page.getByRole('button', { name: t('teamForm.make') }).click();
      const alert = page.getByRole('alert').filter({ has: page.getByRole('link') });
      await alert.waitFor();
      expect(await alert.textContent()).toBe(
        t.markup('teamForm.unknown', { link: (text) => text })
      );
      await alert.getByRole('link').click();

      await page.waitForURL(`${base}/teams`);
      await page.getByRole('main').getByRole('link', { name: village.name }).waitFor();
    });
  });

  it('asks for the sign-in once the session has ended, and comes back afterwards', async () => {
    await asAMaker(async (page, context) => {
      await context.clearCookies({ name: sessionCookie });

      await page.getByRole('button', { name: t('teamForm.make') }).click();

      await page.waitForURL(`${base}/sign-in?next=%2Fteams%2Fnew`);
      const heading = t('signIn.heading', { product: t('app.name') });
      await page.getByRole('heading', { level: 1, name: heading }).waitFor();
    });
  });
});

describe('the account menu', () => {
  it('turns the page dark and keeps it, and signs out, under the policy', async () => {
    const context = await watchedContext({ locale: defaultLocale, colorScheme: 'light' });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/account`, { waitUntil: 'networkidle' });

      const t = textsIn(defaultLocale);
      const label = t('accountMenu.label', { name: session.user.name });
      expect(await page.getAttribute('html', 'data-mode')).toBe('system');
      await page.getByRole('button', { name: label }).click();
      const menu = page.getByRole('menu', { name: label });
      await menu.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(await menu.getByText(session.user.email).isVisible()).toBe(true);

      await menu.getByRole('menuitemradio', { name: t('accountMenu.dark') }).click();
      await page.waitForFunction(() => document.documentElement.dataset.mode === 'dark');
      await expect
        .poll(async () => (await context.cookies()).find((c) => c.name === 'kini.mode')?.value)
        .toBe('dark');
      await page.reload({ waitUntil: 'networkidle' });
      expect(await page.getAttribute('html', 'data-mode')).toBe('dark');

      await page.getByRole('button', { name: label }).click();
      await menu.waitFor();
      expect(await menu.getByRole('menuitemradio').allTextContents()).toEqual([
        t('accountMenu.system'),
        t('accountMenu.light'),
        t('accountMenu.dark'),
      ]);
      await menu.getByRole('menuitem', { name: t('account.signOut') }).click();
      await page.waitForURL(`${base}/`);
      await page.getByRole('button', { name: selectorIn(defaultLocale) }).waitFor();
      expect(await page.getByRole('button', { name: label }).count()).toBe(0);
      expect((await context.cookies()).some((c) => c.name === sessionCookie)).toBe(false);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('live updates', () => {
  const t = textsIn(defaultLocale);
  const renamed = 'Peña del viernes';

  async function asSomeoneWhoStays(visit: (page: Page) => Promise<void>): Promise<void> {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person-who-stays', url: base }]);
    const page = await context.newPage();
    try {
      await visit(page);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      live.changedAt = 0;
      teams = [rondo, village];
      closeStreams();
      await context.close();
    }
  }

  it('show a team that the person made in another window, and go on from there, through the proxy', async () => {
    teams = [rondo];
    await asSomeoneWhoStays(async (page) => {
      await listening(page, () => page.goto(`${base}/teams`, { waitUntil: 'load' }));
      const main = page.getByRole('main');
      expect(await main.getByText(village.name).count()).toBe(0);

      teams = [village, rondo];
      announce(village.id);
      await main.getByText(village.name).waitFor({ timeout: 10_000 });

      teams = [{ ...village, name: renamed }, rondo];
      announce(village.id);
      await main.getByText(renamed).waitFor({ timeout: 10_000 });
      expect(streams.size).toBe(1);
    });
  });

  it('catch up with a team that was made after the page was drawn, and before its stream opened', async () => {
    teams = [rondo];
    await asSomeoneWhoStays(async (page) => {
      const letStreamsIn = await hold(page, /\/api\/v1\/live(\?|$)/);
      await page.goto(`${base}/teams`, { waitUntil: 'domcontentloaded' });
      const main = page.getByRole('main');
      await main.getByText(rondo.name).waitFor();

      teams = [village, rondo];
      live.changedAt = Date.now();
      letStreamsIn();

      await main.getByText(village.name).waitFor({ timeout: 10_000 });
    });
  });

  it('show what came while another page was open, when the browser goes back to a page that it kept', async () => {
    teams = [rondo];
    await asSomeoneWhoStays(async (page) => {
      await page.goto(`${base}/teams`, { waitUntil: 'networkidle' });
      const main = page.getByRole('main');
      await main.getByRole('link', { name: t('teams.make') }).click();
      await main.getByRole('heading', { level: 1, name: t('teams.make') }).waitFor();

      teams = [village, rondo];
      live.changedAt = Date.now();
      await page.goBack();

      await page.waitForURL(`${base}/teams`);
      await main.getByText(village.name).waitFor({ timeout: 10_000 });
    });
  });

  it.each(['/teams/new', '/account'])(
    'never move %s, where somebody may be typing, and reach the top bar on the next page of a team',
    async (path) => {
      await asSomeoneWhoStays(async (page) => {
        const streamsAsked: string[] = [];
        page.on('request', (request) => {
          if (new URL(request.url()).pathname === '/api/v1/live') {
            streamsAsked.push(request.url());
          }
        });
        await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
        expect(streamsAsked).toEqual([]);

        teams = [{ ...rondo, name: renamed }, village];
        live.changedAt = Date.now();
        await page
          .getByRole('navigation', { name: t('nav.label') })
          .getByRole('link', { name: t('nav.team') })
          .click();

        await page.waitForURL(`${base}${teamPath(rondo.shortId, '/team')}`);
        const switcher = `${t('teams.switch')}: ${renamed}`;
        await page.getByRole('button', { name: switcher }).waitFor({ timeout: 10_000 });
        expect(streamsAsked).toHaveLength(1);
      });
    }
  );

  it('give an open page of a team its new name in the tab too, and never an empty one', async () => {
    await asSomeoneWhoStays(async (page) => {
      await listening(page, () =>
        page.goto(`${base}${teamPath(rondo.shortId, '/team')}`, { waitUntil: 'load' })
      );
      await watchTitles(page);

      teams = [{ ...rondo, name: renamed }, village];
      announce(rondo.id);

      await page.getByRole('heading', { level: 1, name: renamed }).waitFor({ timeout: 10_000 });
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.titles)).toEqual(
        [rondo.name, renamed].map((name) => titleOf(defaultLocale, `${t('nav.team')} · ${name}`))
      );
    });
  });
});

describe('the language selector', () => {
  it('turns the page into the other language for someone signed out, under the policy', async () => {
    const context = await watchedContext({ locale: defaultLocale, colorScheme: 'dark' });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      const t = textsIn(defaultLocale);
      await page.getByRole('button', { name: selectorIn(defaultLocale) }).click();
      const menu = page.getByRole('menu', { name: t('language.label') });
      await menu.waitFor();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);
      expect(
        await menu
          .getByRole('menuitem', { name: t(`language.${defaultLocale}`) })
          .getAttribute('aria-current')
      ).toBe('page');

      await menu.getByRole('menuitem', { name: t(`language.${otherLocale}`) }).click();
      await page.waitForURL(`${base}/${otherLocale}`);
      expect(await page.getAttribute('html', 'lang')).toBe(otherLocale);

      await page.getByRole('button', { name: selectorIn(otherLocale) }).waitFor();
      expect(await context.cookies()).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  it('sits in the top bar beside the account menu on a phone, as an icon, and goes back to the first language', async () => {
    const context = await watchedContext({
      locale: otherLocale,
      colorScheme: 'light',
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([{ name: sessionCookie, value: 'stand-in', url: base }]);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/${otherLocale}/account`, { waitUntil: 'networkidle' });

      const t = textsIn(otherLocale);
      const selector = page.getByRole('button', { name: selectorIn(otherLocale) });
      const account = page.getByRole('button', {
        name: t('accountMenu.label', { name: session.user.name }),
      });
      const own = await selector.boundingBox();
      const beside = await account.boundingBox();
      if (own === null || beside === null) {
        throw new Error('the top bar lacks the selector or the account menu');
      }
      expect(Math.abs(own.y + own.height / 2 - (beside.y + beside.height / 2))).toBeLessThan(1);
      expect(own.x + own.width).toBeLessThanOrEqual(beside.x);
      expect(await page.locator('.ds-language-selector__current').isVisible()).toBe(false);

      await selector.click();
      const menu = page.getByRole('menu', { name: t('language.label') });
      await menu.getByRole('menuitem', { name: t(`language.${defaultLocale}`) }).click();
      await page.waitForURL(`${base}/account`);
      expect(await page.getAttribute('html', 'lang')).toBe(defaultLocale);
      await page.getByRole('button', { name: selectorIn(defaultLocale) }).waitFor();
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('the language in the address', () => {
  it('stays the first one for a browser in the other, and drops the prefix of the first', async () => {
    const context = await watchedContext({ locale: otherLocale, colorScheme: 'light' });
    const page = await context.newPage();
    try {
      const start = await page.goto(`${base}/`, { waitUntil: 'networkidle' });

      expect(start?.request().redirectedFrom()).toBeNull();
      expect(page.url()).toBe(`${base}/`);
      expect(await page.getAttribute('html', 'lang')).toBe(defaultLocale);

      await page.goto(`${base}/${defaultLocale}/sign-in`, { waitUntil: 'networkidle' });

      expect(page.url()).toBe(`${base}/sign-in`);
      expect(await page.getAttribute('html', 'lang')).toBe(defaultLocale);
      expect(await context.cookies()).toEqual([]);
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

describe('browser monitoring', () => {
  it('never sends the name of a team, which stands in the title of its pages', async () => {
    const context = await watchedContext({ locale: defaultLocale });
    await context.addCookies([{ name: sessionCookie, value: 'person', url: base }]);
    const posts: string[] = [];
    await context.route(`${base}/rum`, async (route) => {
      posts.push(route.request().postData() ?? '');
      await route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    try {
      await page.goto(`${base}${teamPath(rondo.shortId, '/team')}`, { waitUntil: 'networkidle' });
      expect(await page.title()).toContain(rondo.name);
      await expect.poll(() => posts.length, { timeout: 10_000 }).toBeGreaterThan(0);

      expect(posts.join('\n')).toContain(rondo.shortId);
      expect(posts.join('\n')).not.toContain(rondo.name);
    } finally {
      await context.close();
    }
  });

  it("sends Faro's telemetry to the app's own address, naming the app, without the query", async () => {
    const context = await watchedContext();
    const posts: string[] = [];
    await context.route(`${base}/rum`, async (route) => {
      posts.push(route.request().postData() ?? '');
      await route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/?email=ada%40example.com`, { waitUntil: 'networkidle' });
      const deadline = Date.now() + 10_000;
      while (posts.length === 0 && Date.now() < deadline) {
        await page.waitForTimeout(100);
      }

      const sent = posts.join('\n');
      expect(sent).toContain('"name":"kini-web"');
      expect(sent).toContain('"environment":"test"');
      expect(sent).not.toContain('ada');
      expect(await page.evaluate(() => window.blockedByPolicy)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { otherLocale, testLocale } from '../../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../../test/markup.tsx';
import { rondo, rondoMade, rondoMembers, village } from '../../../../../test/teams.ts';
import { asHtml, textsIn } from '../../../../../test/texts.ts';
import { defaultLocale } from '../../../../i18n/locales.ts';
import type { TeamActivity } from '../../../../lib/teams.ts';

const auth = vi.hoisted(() => ({ requireUser: vi.fn(async (_returnTo: string) => {}) }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'kini.session_token=abc' }),
}));
vi.mock('../../../../lib/auth.ts', () => auth);
vi.mock('../live-page.client.tsx', () => ({ LivePage: () => <i>live</i> }));
vi.mock('../../../../lib/logger.ts', () => ({ getLogger: () => ({ warn: vi.fn() }) }));
vi.mock('../../../../lib/config.ts', () => ({
  getConfig: () => ({ API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
}));

const teamsPath = '/api/v1/teams';
const membersPath = `/api/v1/teams/${rondo.id}/members`;
const activitiesPath = `/api/v1/teams/${rondo.id}/activities`;
const params = { params: Promise.resolve({ team: rondo.shortId }) };

let server: Server;
let answers: Map<string, unknown>;
let asked: (string | undefined)[];
const t = textsIn(defaultLocale);
const live = '<i>live</i>';

beforeEach(async () => {
  asked = [];
  answers = new Map<string, unknown>([
    [teamsPath, { items: [rondo, village] }],
    [membersPath, { items: rondoMembers }],
    [activitiesPath, { items: [rondoMade] }],
  ]);
  server = createServer(({ url = '' }, response) => {
    asked.push(url);
    const body = answers.get(new URL(url, 'http://stand-in').pathname) ?? 503;
    const status = typeof body === 'number' ? body : 200;
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.useRealTimers();
  vi.clearAllMocks();
});

function render(page: ReactNode): string {
  return markupOf(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

function textOf(html: string): string {
  return html
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function titleOf(html: string): string | undefined {
  return /<title>([^<]+)<\/title>/.exec(html)?.[1];
}

describe('your teams', () => {
  async function list(): Promise<string> {
    const { default: Teams } = await import('./page.tsx');
    return render(await Teams());
  }

  it('show each one with its members, and the way to a new one', async () => {
    const html = await list();

    expect(auth.requireUser).toHaveBeenCalledWith('/teams');
    expect(asked).toEqual(['/api/v1/teams?limit=100']);
    expect(linksIn(html)).toEqual(['/teams/new', '/p/k7qp4dxm', '/p/m3t8wz2c']);
    expect(textOf(html)).toContain('El Rondo 3 miembros');
    expect(textOf(html)).toContain('Los del pueblo 1 miembro');
    expect(html).toContain(live);
  });

  it('lead someone without one to making the first, in the other language too', async () => {
    testLocale.current = otherLocale;
    answers.set(teamsPath, { items: [] });
    const other = textsIn(otherLocale);

    const html = await list();

    expect(html).toContain(asHtml(other('teams.emptyTitle')));
    expect(html).toContain(asHtml(other('teams.emptyText')));
    expect(linksIn(html)).toEqual([`/${otherLocale}/teams/new`]);
  });

  it('never look like none while the API cannot say', async () => {
    answers.set(teamsPath, 503);

    await expect(list()).rejects.toThrow('the API answered 503 for the teams');
  });
});

describe('the page that makes a team', () => {
  it('asks a person who is signed in for its name, and leads back to the others', async () => {
    const { default: NewTeam } = await import('./new/page.tsx');

    const html = render(await NewTeam());

    expect(auth.requireUser).toHaveBeenCalledWith('/teams/new');
    expect(linksIn(html)).toEqual(['/teams']);
    expect(html).toContain(`>${asHtml(t('teams.make'))}</h1>`);
    expect(html).toContain('name="name"');
  });

  it('does not listen for changes, which would move what a person types', async () => {
    const { default: NewTeam } = await import('./new/page.tsx');

    expect(render(await NewTeam())).not.toContain(live);
  });
});

describe('the pages of a team', () => {
  it('listen for changes as long as one of them is open', async () => {
    const { default: TeamLayout } = await import('../p/[team]/layout.tsx');

    expect(render(TeamLayout({ children: 'the page' }))).toBe(`${live}the page`);
  });
});

describe("a team's own page", () => {
  async function show(): Promise<string> {
    const { default: TeamPage } = await import('../p/[team]/team/page.tsx');
    return render(await TeamPage(params));
  }

  it('shows who is in it, with what each one is there, and what happened last', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-31T22:59:00.000Z'), toFake: ['Date'] });

    const html = await show();

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/team');
    expect(asked).toContain(`${membersPath}?limit=100`);
    expect(asked).toContain(`${activitiesPath}?limit=10`);
    expect(titleOf(html)).toBe(
      asHtml(t('app.pageTitle', { page: `${t('nav.team')} · El Rondo`, product: t('app.name') }))
    );
    expect(textOf(html)).toContain('3 miembros · desde oct 2026 El Rondo');
    expect(textOf(html)).toContain(
      `Bea Sanz ${t('team.owner')} Ada Lovelace (tú) ${t('team.admin')} Javi Ruiz ${t('team.member')}`
    );
    expect(textOf(html)).toContain('12 oct Bea Sanz creó la peña.');
    expect(linksIn(html)).toEqual([]);
  });

  it('adds the year to a day once that year is over in Spain', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-31T23:30:00.000Z'), toFake: ['Date'] });
    const later: TeamActivity = { ...rondoMade, id: village.id, createdAt: '2026-12-31T23:10:00Z' };
    answers.set(activitiesPath, { items: [later, rondoMade] });

    const html = await show();

    expect(textOf(html)).toContain('1 ene Bea Sanz');
    expect(textOf(html)).toContain('12 oct 2026 Bea Sanz');
  });

  it('names nobody whose account is gone, in the other language too', async () => {
    testLocale.current = otherLocale;
    answers.set(activitiesPath, { items: [{ ...rondoMade, by: null }] });
    const other = textsIn(otherLocale);

    const html = await show();

    expect(textOf(html)).toContain('3 members · since Oct 2026 El Rondo');
    expect(html).toContain(asHtml(other('team.made', { name: other('team.someone') })));
  });
});

describe('the places of a team that are still empty', () => {
  it('say what will come to the round, and in which team', async () => {
    const { default: Round } = await import('../p/[team]/page.tsx');

    const html = render(await Round(params));

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm');
    expect(titleOf(html)).toContain(`${t('nav.round')} · El Rondo`);
    expect(textOf(html)).toContain(`El Rondo ${t('nav.round')} ${t('places.emptyTitle')}`);
    expect(html).toContain(asHtml(t('places.round')));
  });

  it('say what will come to the stats, and in which team', async () => {
    const { default: Stats } = await import('../p/[team]/stats/page.tsx');

    const html = render(await Stats(params));

    expect(auth.requireUser).toHaveBeenCalledWith('/p/k7qp4dxm/stats');
    expect(titleOf(html)).toContain(`${t('nav.stats')} · El Rondo`);
    expect(textOf(html)).toContain(`El Rondo ${t('nav.stats')} ${t('places.emptyTitle')}`);
    expect(html).toContain(asHtml(t('places.stats')));
  });

  it('answer 404 to someone who is not in the team', async () => {
    const { default: Round } = await import('../p/[team]/page.tsx');
    answers.set(teamsPath, { items: [village] });

    await expect(Round(params)).rejects.toHaveProperty('digest', 'NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { otherLocale, testLocale } from '../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../test/markup.tsx';
import { rondo, village } from '../../../../test/teams.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import { defaultLocale } from '../../../i18n/locales.ts';
import { useDrawnAt } from './drawn-at.client.tsx';
import AppLayout from './layout.tsx';

const ada = { name: 'Ada Lovelace', email: 'ada@example.com' };

const request = vi.hoisted(() => ({
  cookies: {} as Record<string, string>,
  user: null as { readonly name: string; readonly email: string } | null,
  teams: [] as readonly unknown[],
  takes: 0,
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePathname: () => '/account',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ locale: testLocale.current }),
  useRouter: () => ({}),
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = request.cookies[name];
      return value === undefined ? undefined : { value };
    },
  }),
}));
vi.mock('../../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../../lib/teams-api.ts', () => ({
  signedInTeams: async () => {
    vi.setSystemTime(Date.now() + request.takes);
    return request.teams;
  },
}));

afterEach(() => {
  vi.useRealTimers();
  request.cookies = {};
  request.user = null;
  request.teams = [];
  request.takes = 0;
});

async function layout(children: ReactNode): Promise<string> {
  return markupOf(await AppLayout({ children }));
}

function Drawn() {
  return <time>{useDrawnAt()}</time>;
}

describe("the app's shell", () => {
  it('holds a skip link, a top bar and one main for someone signed in without a team', async () => {
    request.user = ada;
    const t = textsIn(defaultLocale);

    const html = await layout('page');

    expect(html).toContain(
      `<div class="ds-app-shell"><a class="ds-skip-link" href="#main">${asHtml(t('app.skipToContent'))}</a>`
    );
    expect(html).toMatch(/<header class="ds-top-bar [^"]+">/);
    expect(html).toContain(`aria-label="${asHtml(t('app.home'))}"`);
    expect(html).toMatch(
      /href="\/teams"><img class="[^"]+" src="\/icon.svg" alt="" width="24" height="24"\/>/
    );
    expect(html).toContain(`height="24"/>${asHtml(t('app.name'))}</a>`);
    expect(html).not.toContain('ds-command-palette');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('<nav');
    expect(linksIn(html)).toEqual(['#main', '/teams']);
    expect(html).toMatch(
      /<main id="main" tabindex="-1" class="ds-app-shell__main"><div class="[^"]+">page<\/div><\/main>/
    );
  });

  it('says when it began to read, so that a change during the reading is not missed', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 31, 12), toFake: ['Date'] });
    request.user = ada;
    request.takes = 5000;

    expect(await layout(<Drawn />)).toContain('<time>1798718400000</time>');
    expect(Date.now()).toBe(1_798_718_405_000);
  });

  it('names the team that was open last, and leads to its places, whichever page it is', async () => {
    request.user = ada;
    request.teams = [rondo, village];
    request.cookies = { 'kini.last-team': village.shortId };
    const t = textsIn(defaultLocale);

    const html = await layout('page');

    expect(html).toContain(`aria-label="${asHtml(t('teams.switch'))}: Los del pueblo"`);
    expect(html).toMatch(
      new RegExp(`height="24"/><span class="[^"]+">${asHtml(t('app.name'))}</span></a>`)
    );
    expect(linksIn(html)).toEqual([
      '#main',
      '/p/m3t8wz2c',
      '/p/m3t8wz2c',
      '/p/m3t8wz2c/team',
      '/p/m3t8wz2c/stats',
      '/account',
    ]);
    expect(html).toContain(`<nav aria-label="${asHtml(t('nav.label'))}"`);
  });

  it('offers the languages in the top bar, with the current one on the button', async () => {
    const t = textsIn(defaultLocale);

    const html = await layout('page');

    expect(html).toMatch(
      /<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-labelledby="(\S+)label \1current" class="ds-language-selector__trigger">/
    );
    expect(html).toContain(`hidden="">${asHtml(t('language.label'))}</span>`);
    expect(html).toContain(
      `class="ds-language-selector__current" lang="${defaultLocale}">${asHtml(t(`language.${defaultLocale}`))}</span>`
    );
    expect(html).not.toContain(asHtml(t(`language.${otherLocale}`)));
    expect(html).not.toContain('role="menu"');
  });

  it('puts the account menu after the language selector for someone signed in', async () => {
    request.user = ada;
    request.cookies = { 'kini.mode': 'dark' };
    const t = textsIn(defaultLocale);

    const html = await layout('page');

    expect(html).toMatch(
      new RegExp(
        `<button type="button"[^>]* aria-haspopup="menu" aria-expanded="false"[^>]* aria-label="${asHtml(t('accountMenu.label', { name: ada.name }))}" class="ds-account-menu__trigger">`
      )
    );
    expect(html).toContain(
      '<span class="ds-account-menu__avatar" aria-hidden="true" data-initials="AL"></span>'
    );
    const selector = html.indexOf('class="ds-language-selector__trigger"');
    expect(selector).toBeGreaterThan(-1);
    expect(selector).toBeLessThan(html.indexOf('class="ds-account-menu__trigger"'));
    expect(html).not.toContain(ada.email);
    expect(html).not.toContain('role="menu"');
  });

  it('offers the way to sign in, and no account menu, to someone who is not signed in', async () => {
    const t = textsIn(defaultLocale);

    const html = await layout('page');

    expect(linksIn(html)).toEqual(['#main', '/', '/sign-in']);
    expect(html).toContain(`href="/sign-in">${asHtml(t('signIn.title'))}</a>`);
    expect(html).not.toContain('ds-account-menu');
  });

  it('says it all in the other language when that is chosen, and keeps it in its links', async () => {
    testLocale.current = otherLocale;
    request.user = ada;
    const t = textsIn(otherLocale);

    const html = await layout('page');

    expect(html).toContain(
      `class="ds-language-selector__current" lang="${otherLocale}">${asHtml(t(`language.${otherLocale}`))}</span>`
    );
    expect(html).toContain(`>${asHtml(t('app.skipToContent'))}</a>`);
    expect(linksIn(html)).toEqual(['#main', `/${otherLocale}/teams`]);
  });
});

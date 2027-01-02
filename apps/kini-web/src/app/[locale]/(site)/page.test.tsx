import { afterEach, describe, expect, it, vi } from 'vitest';
import { otherLocale, testLocale } from '../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../test/markup.tsx';
import { rondo, village } from '../../../../test/teams.ts';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import { defaultLocale, locales } from '../../../i18n/locales.ts';
import type { Team } from '../../../lib/teams.ts';
import Front, { generateMetadata } from './page.tsx';

const request = vi.hoisted(() => ({
  user: null as { readonly name: string } | null,
  teams: async (): Promise<readonly unknown[]> => [],
  lastTeam: undefined as string | undefined,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'kini.last-team' && request.lastTeam !== undefined
        ? { value: request.lastTeam }
        : undefined,
  }),
}));
vi.mock('../../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));
vi.mock('../../../lib/teams-api.ts', () => ({ myTeams: () => request.teams() }));

afterEach(() => {
  request.user = null;
  request.teams = async () => [];
  request.lastTeam = undefined;
});

function signedInWith(teams: readonly Team[], lastTeam?: string): void {
  request.user = { name: 'Ada Lovelace' };
  request.teams = async () => teams;
  request.lastTeam = lastTeam;
}

async function expectToOpen(path: string): Promise<void> {
  await expect(Front()).rejects.toMatchObject({ digest: expect.stringContaining(`;${path};`) });
}

describe('the front page', () => {
  it('says what the product does, with the ways in, a picture and three points', async () => {
    const t = textsIn(defaultLocale);

    const html = markupOf(await Front());

    expect(html).toContain(`<p class="ds-hero__label">${asHtml(t('front.label'))}</p>`);
    expect(html).toContain(`<h1 class="ds-hero__title">${asHtml(t('front.title'))}</h1>`);
    expect(html).toContain(`<p class="ds-hero__description">${asHtml(t('front.description'))}</p>`);
    expect(linksIn(html)).toEqual(['/sign-up?next=%2Fteams%2Fnew', '/sign-in']);
    expect(html).toContain(`href="/sign-up?next=%2Fteams%2Fnew">${asHtml(t('front.start'))}</a>`);
    expect(html).toContain(`href="/sign-in">${asHtml(t('front.signIn'))}</a>`);
    expect(
      [...html.matchAll(/<h2 class="ds-point__title">([^<]+)<\/h2>/g)].map(([, title]) => title)
    ).toEqual([
      asHtml(t('front.matchesTitle')),
      asHtml(t('front.ticketTitle')),
      asHtml(t('front.seasonTitle')),
    ]);
    expect(html).toContain(`>${asHtml(t('front.noBets'))}</p>`);
    expect(await generateMetadata()).toEqual({
      title: `${t('app.name')} — ${t('front.title')}`,
      description: t('front.description'),
    });
  });

  it.each(locales)(
    "shows a team's round in a picture that assistive technology reads as one, in %s",
    async (locale) => {
      testLocale.current = locale;
      const t = textsIn(locale);

      const html = markupOf(await Front());

      expect(html).toContain(
        `<div class="ds-app-picture" role="img" aria-label="${asHtml(t('front.pictureLabel'))}"><div class="ds-app-picture__window" inert="">`
      );
      expect(html).toContain(asHtml(t('front.pictureRound', { number: 31 })));
      expect(html).toContain(asHtml(t('front.pictureSetOf', { set: 12, all: 15 })));
      expect(
        [...html.matchAll(/data-tone="accent">([^<]+)<\/span>/g)].map(([, signs]) => signs)
      ).toEqual(['1', '1X2', 'X', '12']);
    }
  );

  it('says it all in the other language when that is chosen, and keeps it in its links', async () => {
    testLocale.current = otherLocale;
    const t = textsIn(otherLocale);

    const html = markupOf(await Front());

    expect(html).toContain(`<h1 class="ds-hero__title">${asHtml(t('front.title'))}</h1>`);
    expect(linksIn(html)).toEqual([
      `/${otherLocale}/sign-up?next=%2Fteams%2Fnew`,
      `/${otherLocale}/sign-in`,
    ]);
    expect(await generateMetadata()).toEqual({
      title: `${t('app.name')} — ${t('front.title')}`,
      description: t('front.description'),
    });
  });

  it('opens the team that someone signed in had open last, in their language', async () => {
    signedInWith([rondo, village], village.shortId);
    await expectToOpen('/p/m3t8wz2c');

    testLocale.current = otherLocale;
    await expectToOpen(`/${otherLocale}/p/m3t8wz2c`);
  });

  it('opens the one they joined last when that one is not theirs, or when there is none', async () => {
    signedInWith([rondo, village], 'zzzzzzzz');
    await expectToOpen('/p/k7qp4dxm');

    signedInWith([village, rondo]);
    await expectToOpen('/p/m3t8wz2c');
  });

  it('leads someone without a team to the page where they make one', async () => {
    signedInWith([], rondo.shortId);

    await expectToOpen('/teams');
  });

  it('fails while nobody can say which teams they have, so that a new try still finds the last one', async () => {
    signedInWith([rondo, village], village.shortId);
    request.teams = async () => Promise.reject(new Error('the API answered 503 for the teams'));

    await expect(Front()).rejects.toThrow('the API answered 503 for the teams');
  });
});

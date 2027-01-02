import { afterEach, describe, expect, it, vi } from 'vitest';
import { otherLocale, testLocale } from '../../../../test/locale.ts';
import { linksIn, markupOf } from '../../../../test/markup.tsx';
import { asHtml, textsIn } from '../../../../test/texts.ts';
import { defaultLocale, locales } from '../../../i18n/locales.ts';
import Front, { generateMetadata } from './page.tsx';

const request = vi.hoisted(() => ({ user: null as { readonly name: string } | null }));

vi.mock('../../../lib/auth.ts', () => ({ signedInUser: async () => request.user }));

afterEach(() => {
  request.user = null;
});

describe('the front page', () => {
  it('says what the product does, with the ways in, a picture and three points', async () => {
    const t = textsIn(defaultLocale);

    const html = markupOf(await Front());

    expect(html).toContain(`<p class="ds-hero__label">${asHtml(t('front.label'))}</p>`);
    expect(html).toContain(`<h1 class="ds-hero__title">${asHtml(t('front.title'))}</h1>`);
    expect(html).toContain(`<p class="ds-hero__description">${asHtml(t('front.description'))}</p>`);
    expect(linksIn(html)).toEqual(['/sign-up', '/sign-in']);
    expect(html).toContain(`href="/sign-up">${asHtml(t('front.signUp'))}</a>`);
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
    expect(linksIn(html)).toEqual([`/${otherLocale}/sign-up`, `/${otherLocale}/sign-in`]);
    expect(await generateMetadata()).toEqual({
      title: `${t('app.name')} — ${t('front.title')}`,
      description: t('front.description'),
    });
  });

  it('sends someone who is signed in to their account, in their language', async () => {
    request.user = { name: 'Ada Lovelace' };
    await expect(Front()).rejects.toMatchObject({ digest: expect.stringContaining(';/account;') });

    testLocale.current = otherLocale;
    await expect(Front()).rejects.toMatchObject({
      digest: expect.stringContaining(`;/${otherLocale}/account;`),
    });
  });
});

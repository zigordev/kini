import '@zigordev/ui/ui.css';
import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { otherLocale } from '../../../../test/locale.ts';
import { cleanup, render } from '../../../../test/render.tsx';
import { rondo, village } from '../../../../test/teams.ts';
import { textsIn } from '../../../../test/texts.ts';
import { defaultLocale, type Locale } from '../../../i18n/locales.ts';
import { CurrentTeam } from './current-team.client.tsx';
import { Navigation } from './navigation.client.tsx';

const route = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('../../../i18n/navigation.ts', () => ({ usePathname: () => route.pathname }));
vi.mock('../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(async () => {
  cleanup();
  await cookieStore.delete('kini.last-team');
  await page.viewport(414, 896);
});

interface Visit {
  readonly pathname: string;
  readonly own?: readonly string[];
  readonly locale?: Locale;
}

async function visit({
  pathname,
  own = [rondo.shortId, village.shortId],
  locale = defaultLocale,
}: Visit): Promise<HTMLElement> {
  route.pathname = pathname;
  return render(
    <CurrentTeam own={own} last={undefined}>
      <Navigation />
    </CurrentTeam>,
    locale
  );
}

function marked(): (string | null)[] {
  return page
    .getByRole('link')
    .elements()
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);
}

describe('the main navigation', () => {
  it("shows the team's places and the account as a bar on a phone, with links of the router", async () => {
    await page.viewport(390, 844);
    const t = textsIn(defaultLocale);

    await visit({ pathname: '/p/m3t8wz2c/stats' });

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav).toBeVisible();
    const links = nav.getByRole('link').elements();
    expect(links.map((link) => `${link.textContent} ${link.getAttribute('href')}`)).toEqual([
      `${t('nav.round')} /p/m3t8wz2c`,
      `${t('nav.team')} /p/m3t8wz2c/team`,
      `${t('nav.stats')} /p/m3t8wz2c/stats`,
      `${t('nav.account')} /account`,
    ]);
    expect(links.every((link) => link.hasAttribute('data-next-link'))).toBe(true);
    expect(marked()).toEqual([t('nav.stats')]);
  });

  it('shows them beside the page on a computer, in the other language too', async () => {
    await page.viewport(1280, 800);
    const t = textsIn(otherLocale);

    await visit({ pathname: '/p/k7qp4dxm/team', locale: otherLocale });

    const nav = page.getByRole('navigation', { name: t('nav.label') });
    await expect.element(nav.getByRole('link', { name: t('nav.round') })).toBeVisible();
    expect(marked()).toEqual([t('nav.team')]);
  });

  it('marks the round on the address of the team alone, and the account on its own page', async () => {
    const t = textsIn(defaultLocale);

    await visit({ pathname: '/p/k7qp4dxm' });
    expect(marked()).toEqual([t('nav.round')]);
    cleanup();

    await visit({ pathname: '/account' });
    expect(marked()).toEqual([t('nav.account')]);
    cleanup();

    await visit({ pathname: '/teams' });
    expect(marked()).toEqual([]);
  });

  it('shows nothing to someone without a team', async () => {
    const container = await visit({ pathname: '/account', own: [] });

    expect(container.innerHTML).toBe('');
  });
});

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
import { OwnHome } from './own-home.client.tsx';

vi.mock('../../../i18n/navigation.ts', () => ({ usePathname: () => '/account' }));
vi.mock('../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(async () => {
  cleanup();
  await page.viewport(414, 896);
});

async function show(own: readonly string[], locale: Locale = defaultLocale): Promise<void> {
  await render(
    <CurrentTeam own={own} last={village.shortId}>
      <OwnHome />
    </CurrentTeam>,
    locale
  );
}

function home(locale: Locale = defaultLocale) {
  return page.getByRole('link', { name: textsIn(locale)('app.home') });
}

describe('the logo of the app', () => {
  it('leads to the round of the current team, with a link of the router', async () => {
    await show([rondo.shortId, village.shortId]);

    await expect.element(home()).toHaveAttribute('href', '/p/m3t8wz2c');
    await expect.element(home()).toHaveAttribute('data-next-link');
  });

  it('leads someone without a team to the page where they make one', async () => {
    await show([], otherLocale);

    await expect.element(home(otherLocale)).toHaveAttribute('href', '/teams');
  });

  it('leaves its name out on a phone, where the name of the team needs the room', async () => {
    const name = page.getByText(textsIn(defaultLocale)('app.name'), { exact: true });
    await page.viewport(390, 844);

    await show([rondo.shortId]);
    await expect.element(name).not.toBeVisible();
    await page.viewport(600, 844);
    await expect.element(name).toBeVisible();

    cleanup();
    await page.viewport(390, 844);
    await show([]);
    await expect.element(name).toBeVisible();
  });
});

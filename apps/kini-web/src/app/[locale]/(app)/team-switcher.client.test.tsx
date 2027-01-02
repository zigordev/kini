import '@zigordev/ui/ui.css';
import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { otherLocale } from '../../../../test/locale.ts';
import { cleanup, render } from '../../../../test/render.tsx';
import { rondo, village } from '../../../../test/teams.ts';
import { textsIn } from '../../../../test/texts.ts';
import { defaultLocale } from '../../../i18n/locales.ts';
import { CurrentTeam } from './current-team.client.tsx';
import { TeamSwitcher } from './team-switcher.client.tsx';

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

function switcher(last?: string) {
  return (
    <CurrentTeam own={[rondo.shortId, village.shortId]} last={last}>
      <TeamSwitcher teams={[rondo, village]} />
    </CurrentTeam>
  );
}

describe('the team switcher', () => {
  it('names the team on show, and opens the others and the way to a new one in a menu', async () => {
    await page.viewport(1280, 800);
    route.pathname = '/p/k7qp4dxm/stats';
    const t = textsIn(defaultLocale);
    await render(switcher());

    await userEvent.click(page.getByRole('button', { name: `${t('teams.switch')}: El Rondo` }));

    const menu = page.getByRole('menu', { name: t('teams.title') });
    await expect.element(menu).toBeVisible();
    const items = menu.getByRole('menuitem').elements();
    expect(items.map((item) => `${item.textContent} ${item.getAttribute('href')}`)).toEqual([
      'El Rondo3 miembros /p/k7qp4dxm',
      'Los del pueblo1 miembro /p/m3t8wz2c',
      `${t('teams.make')} /teams/new`,
    ]);
    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual(['true', null, null]);
    expect(items.every((item) => item.hasAttribute('data-next-link'))).toBe(true);
  });

  it('opens a sheet on a phone, and marks the team used last on a page of no team, in the other language too', async () => {
    await page.viewport(390, 844);
    route.pathname = '/account';
    const t = textsIn(otherLocale);
    await render(switcher(village.shortId), otherLocale);

    await userEvent.click(
      page.getByRole('button', { name: `${t('teams.switch')}: Los del pueblo` })
    );

    const sheet = page.getByRole('dialog', { name: t('teams.title') });
    await expect.element(sheet).toBeVisible();
    const last = sheet.getByRole('link', { name: 'Los del pueblo 1 member' });
    await expect.element(last).toHaveAttribute('href', '/p/m3t8wz2c');
    await expect.element(last).toHaveAttribute('aria-current', 'true');
    await expect
      .element(sheet.getByRole('link', { name: 'El Rondo 3 members' }))
      .not.toHaveAttribute('aria-current');
    await expect
      .element(sheet.getByRole('link', { name: t('teams.make') }))
      .toHaveAttribute('href', '/teams/new');
    await expect.element(sheet.getByRole('button', { name: t('teams.close') })).toBeVisible();
  });

  it('shows nothing to someone without a team', async () => {
    route.pathname = '/teams';
    const container = await render(
      <CurrentTeam own={[]} last={undefined}>
        <TeamSwitcher teams={[]} />
      </CurrentTeam>
    );

    expect(container.innerHTML).toBe('');
  });
});

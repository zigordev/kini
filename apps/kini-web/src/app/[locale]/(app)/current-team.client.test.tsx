import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../test/render.tsx';
import { rondo, village } from '../../../../test/teams.ts';
import { CurrentTeam, useCurrentTeam } from './current-team.client.tsx';

const route = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('../../../i18n/navigation.ts', () => ({ usePathname: () => route.pathname }));

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await cookieStore.delete('kini.last-team');
});

const own = [rondo.shortId, village.shortId];
const named = page.getByRole('status');

function Name() {
  return <output>{useCurrentTeam() ?? 'none'}</output>;
}

async function show(pathname: string, last?: string, teams = own): Promise<void> {
  route.pathname = pathname;
  await render(
    <CurrentTeam own={teams} last={last}>
      <Name />
    </CurrentTeam>
  );
}

async function kept(): Promise<string | undefined> {
  return (await cookieStore.get('kini.last-team'))?.value;
}

describe('the current team', () => {
  it('is the one in the address, whichever was open last, and is kept in a cookie', async () => {
    await show('/p/m3t8wz2c/team', rondo.shortId);

    await expect.element(named).toHaveTextContent('m3t8wz2c');
    await vi.waitFor(async () => expect(await kept()).toBe('m3t8wz2c'));
  });

  it('is the one that was open last on a page of no team', async () => {
    await show('/account', village.shortId);

    await expect.element(named).toHaveTextContent('m3t8wz2c');
    expect(await kept()).toBeUndefined();
  });

  it('is the first of the list for someone who has opened none, or only others', async () => {
    await show('/account');
    await expect.element(named).toHaveTextContent('k7qp4dxm');
    cleanup();

    await show('/p/zzzzzzzz', 'zzzzzzzz');
    await expect.element(named).toHaveTextContent('k7qp4dxm');
    expect(await kept()).toBeUndefined();
  });

  it('is kept again on each page of it, whatever another window left meanwhile', async () => {
    function App() {
      const [pathname, go] = useState('/p/m3t8wz2c');
      const [times, draw] = useState(1);
      route.pathname = pathname;
      return (
        <CurrentTeam own={[...own]} last={rondo.shortId}>
          <Name />
          <button type="button" onClick={() => draw(times + 1)}>
            drawn {times}
          </button>
          <button type="button" onClick={() => go('/p/m3t8wz2c/stats')}>
            stats
          </button>
        </CurrentTeam>
      );
    }
    await render(<App />);
    await vi.waitFor(async () => expect(await kept()).toBe('m3t8wz2c'));

    await cookieStore.set('kini.last-team', rondo.shortId);
    await userEvent.click(page.getByRole('button', { name: 'drawn 1' }));
    await expect.element(page.getByRole('button', { name: 'drawn 2' })).toBeVisible();
    expect(await kept()).toBe('k7qp4dxm');

    await userEvent.click(page.getByRole('button', { name: 'stats' }));
    await vi.waitFor(async () => expect(await kept()).toBe('m3t8wz2c'));
    await expect.element(named).toHaveTextContent('m3t8wz2c');
  });

  it('is none for someone without a team', async () => {
    await show('/teams', rondo.shortId, []);

    await expect.element(named).toHaveTextContent('none');
  });

  it('stays the one that was left when a page of no team opens', async () => {
    function App() {
      const [pathname, go] = useState('/p/m3t8wz2c');
      route.pathname = pathname;
      return (
        <CurrentTeam own={own} last={rondo.shortId}>
          <Name />
          <button type="button" onClick={() => go('/account')}>
            leave
          </button>
        </CurrentTeam>
      );
    }
    await render(<App />);
    await expect.element(named).toHaveTextContent('m3t8wz2c');

    await userEvent.click(page.getByRole('button', { name: 'leave' }));

    expect(route.pathname).toBe('/account');
    await expect.element(named).toHaveTextContent('m3t8wz2c');
  });

  it('is not kept in a browser that does not let a page keep it, and the page goes on', async () => {
    vi.stubGlobal('cookieStore', { set: vi.fn(async () => Promise.reject(new Error('blocked'))) });
    await show('/p/m3t8wz2c');
    await expect.element(named).toHaveTextContent('m3t8wz2c');
    cleanup();

    vi.stubGlobal('cookieStore', undefined);
    await show('/p/m3t8wz2c');
    await expect.element(named).toHaveTextContent('m3t8wz2c');

    vi.unstubAllGlobals();
    expect(await kept()).toBeUndefined();
  });
});

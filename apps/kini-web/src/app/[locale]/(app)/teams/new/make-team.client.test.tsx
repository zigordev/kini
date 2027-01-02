import type { ComponentPropsWithRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { otherLocale } from '../../../../../../test/locale.ts';
import { cleanup, render } from '../../../../../../test/render.tsx';
import { rondo } from '../../../../../../test/teams.ts';
import { textsIn } from '../../../../../../test/texts.ts';
import { defaultLocale } from '../../../../../i18n/locales.ts';
import { MakeTeam } from './make-team.client.tsx';

const api = vi.hoisted(() => ({ create: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('../../../../../lib/browser-api.ts', () => ({
  browserApi: { useMutation: () => ({ mutateAsync: api.create }) },
}));
vi.mock('../../../../../i18n/navigation.ts', () => ({ useRouter: () => router }));
vi.mock('../../../../../lib/link.ts', () => ({
  Link: (props: ComponentPropsWithRef<'a'>) => <a {...props} data-next-link="" />,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const t = textsIn(defaultLocale);
const name = page.getByRole('textbox', { name: t('teamForm.name') });
const make = page.getByRole('button', { name: t('teamForm.make') });

describe('making a team', () => {
  it('asks for its name before it sends anything', async () => {
    await render(<MakeTeam />);
    await expect.element(name).toHaveAccessibleDescription(t('teamForm.nameHint'));
    await expect.element(name).toHaveAttribute('maxlength', '50');

    await userEvent.fill(name, '   ');
    await userEvent.click(make);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    await expect.element(name).toHaveFocus();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('opens the page of the team that was made', async () => {
    api.create.mockResolvedValue(rondo);
    await render(<MakeTeam />);

    await userEvent.fill(name, ' El Rondo ');
    await userEvent.click(make);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/p/k7qp4dxm/team'));
    expect(api.create).toHaveBeenCalledExactlyOnceWith({ body: { name: 'El Rondo' } });
    expect(router.refresh).toHaveBeenCalled();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });

  it('sends one press only, and stays busy until the answer is there', async () => {
    const answer = Promise.withResolvers<typeof rondo>();
    api.create.mockReturnValue(answer.promise);
    await render(<MakeTeam />);
    await userEvent.fill(name, 'El Rondo');

    await userEvent.click(make);
    await expect.element(make).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(make, { force: true });
    await userEvent.type(name, '{Enter}');
    answer.resolve(rondo);

    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    await expect.element(make).not.toHaveAttribute('aria-busy');
    expect(api.create).toHaveBeenCalledOnce();
    expect(router.push).toHaveBeenCalledOnce();
  });

  it('asks the server for the page again once the session has ended, which leads to the sign-in', async () => {
    api.create.mockRejectedValue({ status: 401, code: 'auth.unauthenticated' });
    await render(<MakeTeam />);

    await userEvent.fill(name, 'El Rondo');
    await userEvent.click(make);

    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalledOnce());
    expect(router.push).not.toHaveBeenCalled();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['no answer came', new TypeError('Failed to fetch')],
    ['the API did not answer the web app', { code: 'AUTH_UNAVAILABLE' }],
    ['something else answered', '<html>Bad gateway</html>'],
  ])(
    'leads to the list of the teams, where the new one may stand, when %s',
    async (_when, error) => {
      api.create.mockRejectedValue(error);
      await render(<MakeTeam />);

      await userEvent.fill(name, 'El Rondo');
      await userEvent.click(make);

      const alert = page.getByRole('alert');
      await expect
        .element(alert)
        .toHaveTextContent(t.markup('teamForm.unknown', { link: (text) => text }));
      await expect.element(alert.getByRole('link')).toHaveAttribute('href', '/teams');
      await expect.element(alert.getByRole('link')).toHaveAttribute('data-next-link');
      await expect.element(name).toHaveValue('El Rondo');
      expect(router.refresh).not.toHaveBeenCalled();
    }
  );

  it.each([
    [{ status: 409, code: 'team.too_many' }, 'teamForm.tooMany'],
    [{ status: 500, code: 'server.error' }, 'teamForm.failed'],
  ] as const)('says why nothing was made, and keeps the name (%#)', async (error, text) => {
    api.create.mockRejectedValueOnce(error).mockResolvedValueOnce(rondo);
    await render(<MakeTeam />);

    await userEvent.fill(name, 'El Rondo');
    await userEvent.click(make);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t(text));
    await expect.element(name).toHaveValue('El Rondo');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();

    await userEvent.click(make);
    await vi.waitFor(() => expect(router.push).toHaveBeenCalled());
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  });

  it('asks in the other language when that is chosen', async () => {
    const other = textsIn(otherLocale);
    await render(<MakeTeam />, otherLocale);

    await expect
      .element(page.getByRole('textbox', { name: other('teamForm.name') }))
      .toHaveAccessibleDescription(other('teamForm.nameHint'));
  });
});

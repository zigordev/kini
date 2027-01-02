import type { UseLiveUpdatesOptions } from '@zigordev/live/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '../../../../test/render.tsx';
import { rondo } from '../../../../test/teams.ts';
import { DrawnAt } from './drawn-at.client.tsx';
import { LivePage } from './live-page.client.tsx';

const live = vi.hoisted(() => ({ options: undefined as UseLiveUpdatesOptions | undefined }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('@zigordev/live/react', () => ({
  useLiveUpdates: (options: UseLiveUpdatesOptions) => {
    live.options = options;
    return 'open';
  },
}));
vi.mock('../../../i18n/navigation.ts', () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('a live page', () => {
  it('says when the page was drawn, so that it catches up with what came before its stream', async () => {
    const time = Date.UTC(2026, 11, 31, 12);

    await render(
      <DrawnAt time={time}>
        <LivePage />
      </DrawnAt>
    );

    expect(live.options?.drawnAt).toBe(time);
  });

  it('catches up in any case where nothing says when it was drawn', async () => {
    await render(<LivePage />);

    expect(live.options?.drawnAt).toBe(0);
  });

  it('is asked for again on each change, and after a gap, and shows nothing of its own', async () => {
    const container = await render(<LivePage />);
    expect(container.innerHTML).toBe('');
    expect(router.refresh).not.toHaveBeenCalled();

    live.options?.onChange({
      channel: 'person:01938c2e-0000-7000-8000-000000000001',
      changes: [{ type: 'team.created', id: rondo.id }],
    });
    expect(router.refresh).toHaveBeenCalledTimes(1);

    live.options?.onResync?.();
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });
});

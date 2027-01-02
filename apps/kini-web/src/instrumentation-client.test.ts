import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the start of every page', () => {
  it('makes a refresh that gets lost go out again once the app answers', async () => {
    const send = vi
      .fn<typeof fetch>(async () => new Response('the round'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const location = new URL('http://kini.localhost/el-rondo');
    vi.stubGlobal('window', Object.assign(new EventTarget(), { fetch: send, location }));

    await import('./instrumentation-client.ts');
    const answer = await window.fetch('/el-rondo?_rsc=1a2b', { headers: { rsc: '1' } });

    expect(await answer.text()).toBe('the round');
    expect(send.mock.calls.map(([asked]) => asked)).toEqual([
      '/el-rondo?_rsc=1a2b',
      '/health',
      '/el-rondo?_rsc=1a2b',
    ]);
  });
});

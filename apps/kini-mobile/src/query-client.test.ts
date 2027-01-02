import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from './api';
import { createQueryClient, forgetPerson } from './query-client';
import { RequestTimeoutError, withTimeout } from './timeout';

describe('the app’s queries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fail after one timeout, without asking the API again', async () => {
    const fetcher = vi.fn(() => new Promise<Response>(() => undefined));
    const me = createApi(withTimeout(fetcher, 50)).queryOptions('get', '/api/v1/me');
    const outcome = expect(createQueryClient().fetchQuery(me)).rejects.toBeInstanceOf(
      RequestTimeoutError
    );

    await vi.advanceTimersByTimeAsync(50);

    await outcome;
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('ask the API three more times after an ordinary failure', async () => {
    const fetcher = vi.fn(() => Promise.reject(new TypeError('Network request failed')));
    const me = createApi(withTimeout(fetcher)).queryOptions('get', '/api/v1/me');
    const outcome = expect(createQueryClient().fetchQuery(me)).rejects.toThrow(
      'Network request failed'
    );

    await vi.advanceTimersByTimeAsync(7_000);

    await outcome;
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});

describe('forgetPerson', () => {
  it('forgets everything the app has read, so the next person on this phone sees none of it', () => {
    const client = createQueryClient();
    client.setQueryData(['get', '/api/v1/me'], { name: 'Ada Lovelace' });

    forgetPerson(client);

    expect(client.getQueryCache().getAll()).toEqual([]);
  });
});

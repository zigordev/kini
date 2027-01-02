import { describe, expect, it, vi } from 'vitest';
import { createApi } from './api';

describe('createApi', () => {
  it('gives the typed client of the API with its query hooks', () => {
    const api = createApi();

    expect(typeof api.client.GET).toBe('function');
    expect(typeof api.useQuery).toBe('function');
    expect(typeof api.useMutation).toBe('function');
  });

  it('sends every request through the fetch it is given', async () => {
    const fetcher = vi.fn(async () => Response.json({ name: 'Ada Lovelace' }));

    const { data } = await createApi(fetcher).client.GET('/api/v1/me');

    expect(data).toEqual({ name: 'Ada Lovelace' });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

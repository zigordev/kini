import { createKiniApiClient } from 'kini-api-client';
import createQueryHooks from 'openapi-react-query';
import { apiUrl } from './config';
import { withTimeout } from './timeout';

export function createApi(fetcher = withTimeout()) {
  const client = createKiniApiClient({ baseUrl: apiUrl(), fetch: fetcher });
  return { client, ...createQueryHooks(client) };
}

export type Api = ReturnType<typeof createApi>;

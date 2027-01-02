import { QueryClient } from '@tanstack/react-query';
import { shouldRetry } from './timeout';

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } });
}

export function forgetPerson(client: QueryClient): void {
  client.clear();
}

import { visitorHeaders } from '@zigordev/auth/next';
import { createKiniApiClient, type KiniApiClient } from 'kini-api-client';
import { headers } from 'next/headers';
import { getConfig } from './config.ts';

export async function serverApi(): Promise<KiniApiClient> {
  return createKiniApiClient({
    baseUrl: getConfig().API_URL,
    headers: visitorHeaders(await headers()),
  });
}

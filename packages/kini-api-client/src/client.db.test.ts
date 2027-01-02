import { type AddressInfo, createServer } from 'node:net';
import { createLogger } from '@zigordev/otel';
import { useTestDatabase } from '@zigordev/test/postgres';
import { type Server, start } from 'kini-api/src/start.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createKiniApiClient, type KiniApiClient } from './index.ts';

const database = useTestDatabase();
let server: Server;
let client: KiniApiClient;

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

beforeAll(async () => {
  const port = await freePort();
  server = await start({
    env: {
      OTEL_SERVICE_NAME: 'kini-api',
      DATABASE_URL: database.url,
      HOST: '127.0.0.1',
      PORT: String(port),
    },
    logger: createLogger({ service: 'kini-api', destination: { write: () => true } }),
  });
  client = createKiniApiClient({ baseUrl: `http://127.0.0.1:${port}` });
});

afterAll(async () => {
  await server.stop('SIGTERM');
});

describe('the client against the running API', () => {
  it('gives back the problem of an error, with its code', async () => {
    const nobody = await client.GET('/api/v1/me');

    expect(nobody.response.status).toBe(401);
    expect(nobody.data).toBeUndefined();
    expect(nobody.error).toMatchObject({ status: 401, code: 'auth.unauthenticated' });
  });
});

import { type AddressInfo, createServer } from 'node:net';
import { createLogger } from '@zigordev/otel';
import { useTestDatabase } from '@zigordev/test/postgres';
import { users } from 'kini-api/src/db/schema.ts';
import { type Server, start } from 'kini-api/src/start.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createKiniApiClient } from './index.ts';

const ada = { email: 'ada@example.com', password: 'correct horse battery staple' };
const database = useTestDatabase();
let server: Server;
let baseUrl: string;

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function askSignIn(route: string, body: Readonly<Record<string, string>>): Promise<Response> {
  const response = await fetch(`${baseUrl}/api/auth/${route}/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseUrl },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(200);
  return response;
}

async function sessionOfAda(): Promise<Readonly<Record<string, string>>> {
  await askSignIn('sign-up', { ...ada, name: 'Ada Lovelace' });
  await server.app.db.update(users).set({ emailVerified: true });
  const signedIn = await askSignIn('sign-in', ada);
  const cookies = signedIn.headers.getSetCookie().map((cookie) => cookie.split(';')[0]);
  return { cookie: cookies.join('; '), origin: baseUrl };
}

beforeAll(async () => {
  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = await start({
    env: {
      OTEL_SERVICE_NAME: 'kini-api',
      DATABASE_URL: database.url,
      HOST: '127.0.0.1',
      PORT: String(port),
      AUTH_SECRET: 'a-test-secret-that-is-long-enough-for-better-auth',
      AUTH_URL: baseUrl,
      KAFKA_BROKERS: `127.0.0.1:${await freePort()}`,
      KAFKA_USERNAME: 'kini-api',
      KAFKA_PASSWORD: 'nobody-listens-there',
    },
    logger: createLogger({ service: 'kini-api', destination: { write: () => true } }),
  });
});

afterAll(async () => {
  await server.stop('SIGTERM');
});

describe('the client against the running API', () => {
  it('registers a phone of the person who is signed in, and forgets it by its id', async () => {
    const client = createKiniApiClient({ baseUrl, headers: await sessionOfAda() });

    const me = await client.GET('/api/v1/me');
    const registered = await client.POST('/api/v1/devices', {
      body: { token: 'a-push-token-of-adas-phone', platform: 'ios' },
    });
    const params = { path: { deviceId: registered.data?.id ?? '' } };
    const removed = await client.DELETE('/api/v1/devices/{deviceId}', { params });
    const again = await client.DELETE('/api/v1/devices/{deviceId}', { params });

    expect(me.data).toMatchObject({ name: 'Ada Lovelace', email: ada.email });
    expect(registered.response.status).toBe(201);
    expect(registered.data?.platform).toBe('ios');
    expect(removed.response.status).toBe(204);
    expect(again.error).toMatchObject({ status: 404, code: 'device.not_found' });
  });

  it('gives back the problem of an error, with its code', async () => {
    const nobody = await createKiniApiClient({ baseUrl }).GET('/api/v1/me');

    expect(nobody.response.status).toBe(401);
    expect(nobody.data).toBeUndefined();
    expect(nobody.error).toMatchObject({ status: 401, code: 'auth.unauthenticated' });
  });
});

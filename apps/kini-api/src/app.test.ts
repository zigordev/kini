import { createLogger } from '@zigordev/otel';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type App, buildApp } from './app.ts';
import { readConfig } from './config.ts';

let app: App;
let lines: string[];

beforeEach(async () => {
  lines = [];
  const config = readConfig({
    OTEL_SERVICE_NAME: 'kini-api',
    DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/nothing',
  });
  const logger = createLogger({
    service: config.OTEL_SERVICE_NAME,
    destination: { write: (line: string) => lines.push(line) },
  });
  app = await buildApp({ config, logger });
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

describe('GET /health', () => {
  it('answers 503 error, naming the database, while the database cannot be reached', async () => {
    vi.stubEnv('OTEL_SERVICE_VERSION', '1f3a9c2');
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: 'error',
      service: 'kini-api',
      version: '1f3a9c2',
      components: { db: { status: 'down' }, flags: { status: 'up' } },
    });
  });

  it('writes no log line', async () => {
    await app.inject({ method: 'GET', url: '/health' });

    expect(lines).toEqual([]);
  });
});

describe("the template's examples, which Kini leaves out", () => {
  it.each([
    ['GET', '/api/v1/hello'],
    ['GET', '/api/v1/notes'],
    ['POST', '/api/v1/devices/test-push'],
  ] as const)('%s %s answers 404', async (method, url) => {
    const response = await app.inject({ method, url });

    expect(response.statusCode).toBe(404);
  });
});

describe('a path that no route matches', () => {
  it('answers 404', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/nothing' });

    expect(response.statusCode).toBe(404);
  });
});

describe('sign-in, while its settings are absent', () => {
  it('serves no sign-in routes and no stream, and the other routes answer 401', async () => {
    const signIn = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: {},
    });
    const stream = await app.inject({ method: 'GET', url: '/api/v1/live' });

    expect(signIn.statusCode).toBe(404);
    expect(stream.statusCode).toBe(404);
    for (const url of ['/api/v1/me', '/api/v1/teams']) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
    }
  });
});

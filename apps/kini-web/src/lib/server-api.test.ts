import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverApi } from './server-api.ts';

const visit = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({ headers: async () => visit.headers }));
vi.mock('./config.ts', () => ({ getConfig: () => ({ API_URL: address() }) }));

let server: Server;
let seen: IncomingHttpHeaders[];

function address(): string {
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  seen = [];
  server = createServer(({ headers }, response) => {
    seen.push(headers);
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ name: 'Ada Lovelace' }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('serverApi', () => {
  it('asks the API as the visitor: with their cookie, and under the address they came from', async () => {
    visit.headers = new Headers({
      cookie: 'kini.session_token=abc',
      'cf-connecting-ip': '203.0.113.7',
      'x-forwarded-for': '172.18.0.9',
      'user-agent': 'a browser',
    });

    const { data } = await (await serverApi()).GET('/api/v1/me');

    expect(data).toEqual({ name: 'Ada Lovelace' });
    expect(seen).toEqual([
      expect.objectContaining({
        cookie: 'kini.session_token=abc',
        'cf-connecting-ip': '203.0.113.7',
        'x-forwarded-for': '172.18.0.9',
      }),
    ]);
    expect(seen[0]?.['user-agent']).not.toBe('a browser');
  });

  it('sends nothing that the visitor did not send', async () => {
    visit.headers = new Headers();

    await (await serverApi()).GET('/api/v1/me');

    for (const name of ['cookie', 'cf-connecting-ip', 'x-forwarded-for']) {
      expect(seen[0]).not.toHaveProperty(name);
    }
  });
});

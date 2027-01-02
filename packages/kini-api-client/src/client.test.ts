import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { render } from 'kini-client-generator';
import { describe, expect, it } from 'vitest';
import { createKiniApiClient } from './index.ts';

const document = new URL('../../../apps/kini-api/openapi.json', import.meta.url);
const schema = new URL('./generated/schema.ts', import.meta.url);

describe('the generated types', () => {
  it('are what the committed OpenAPI file gives. Run pnpm run generate after a change', async () => {
    expect(readFileSync(schema, 'utf8')).toBe(await render(document));
  });
});

describe('openapi-typescript', () => {
  it('still needs TypeScript 5. When this fails, record 0036 says how its exception goes', () => {
    const generator = createRequire(import.meta.resolve('kini-client-generator'));
    const manifest = generator('openapi-typescript/package.json') as {
      readonly version: string;
      readonly peerDependencies: { readonly typescript: string };
    };
    const majors = [...manifest.peerDependencies.typescript.matchAll(/(\d+)(?=\.|\s|$|\b)/g)].map(
      (match) => Number(match[1])
    );

    expect(majors.every((major) => major < 7)).toBe(true);
  });
});

const ada = {
  id: '01938c2e-0000-7000-8000-000000000001',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerified: true,
};

describe('createKiniApiClient', () => {
  it('asks the address it is given, and sends no credentials of its own', async () => {
    const seen: Request[] = [];
    const client = createKiniApiClient({
      baseUrl: 'http://api.test',
      fetch: async (request) => {
        seen.push(request as Request);
        return Response.json(ada);
      },
    });

    const { data } = await client.GET('/api/v1/me');

    expect(data).toEqual(ada);
    expect(seen[0]?.url).toBe('http://api.test/api/v1/me');
    expect(seen[0]?.headers.has('authorization')).toBe(false);
    expect(seen[0]?.headers.has('cookie')).toBe(false);
  });

  it('sends the headers it is given, such as the cookie of the person a page is for', async () => {
    const seen: Request[] = [];
    const client = createKiniApiClient({
      baseUrl: 'http://api.test',
      headers: { cookie: 'kini.session_token=abc' },
      fetch: async (request) => {
        seen.push(request as Request);
        return Response.json(ada);
      },
    });

    await client.GET('/api/v1/me');

    expect(seen[0]?.headers.get('cookie')).toBe('kini.session_token=abc');
  });
});

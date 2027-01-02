import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rondo, rondoMade, rondoMembers, village } from '../../test/teams.ts';
import { activitiesOf, membersOf, requireTeam, signedInTeams } from './teams-api.ts';

const auth = vi.hoisted(() => ({
  requireUser: vi.fn(),
  signedInUser: vi.fn(async (): Promise<unknown> => ({ name: 'Ada Lovelace' })),
}));
const log = vi.hoisted(() => ({ warn: vi.fn() }));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'kini.session_token=abc' }),
}));
vi.mock('./auth.ts', () => auth);
vi.mock('./logger.ts', () => ({ getLogger: () => log }));
vi.mock('./config.ts', () => ({
  getConfig: () => ({ API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
}));

const noSuchPage = 'NEXT_HTTP_ERROR_FALLBACK;404';

let server: Server;
let answer: { status: number; body: unknown };
let asked: (string | undefined)[];

beforeEach(async () => {
  asked = [];
  answer = { status: 200, body: { items: [rondo, village] } };
  server = createServer((request, response) => {
    asked.push(request.url);
    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  vi.clearAllMocks();
});

describe('the teams of the person signed in', () => {
  it('are the ones that the API lists', async () => {
    expect(await signedInTeams()).toEqual([rondo, village]);
    expect(asked).toEqual(['/api/v1/teams?limit=100']);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('are none for a visitor, and the API is not asked', async () => {
    auth.signedInUser.mockResolvedValueOnce(null);

    expect(await signedInTeams()).toEqual([]);
    expect(asked).toEqual([]);
  });

  it('are none while the API cannot say, and the log says why', async () => {
    answer = { status: 503, body: {} };

    expect(await signedInTeams()).toEqual([]);

    expect(log.warn).toHaveBeenCalledWith({
      event: 'api.unreachable',
      error: new Error('the API answered 503 for the teams'),
    });
  });
});

describe("the check of a team's page", () => {
  it('lets a member through, and sends a visitor back to the same page after signing in', async () => {
    expect(await requireTeam('k7qp4dxm', '/stats')).toEqual(rondo);
    expect(await requireTeam('m3t8wz2c')).toEqual(village);

    expect(auth.requireUser.mock.calls).toEqual([['/p/k7qp4dxm/stats'], ['/p/m3t8wz2c']]);
  });

  it('answers 404 to anyone else, so that the address gives nothing away', async () => {
    await expect(requireTeam('zzzzzzzz')).rejects.toHaveProperty('digest', noSuchPage);
    await expect(requireTeam('a b/c')).rejects.toHaveProperty('digest', noSuchPage);
    expect(auth.requireUser).toHaveBeenLastCalledWith('/p/a%20b%2Fc');
  });

  it('fails while the API cannot say, and never calls a member a stranger', async () => {
    answer = { status: 503, body: {} };

    await expect(requireTeam('k7qp4dxm')).rejects.toThrow('the API answered 503 for the teams');
  });
});

describe('what a team holds', () => {
  it('comes from the API: its members, and what happened last', async () => {
    answer.body = { items: rondoMembers };
    expect(await membersOf(rondo.id)).toEqual(rondoMembers);

    answer.body = { items: [rondoMade] };
    expect(await activitiesOf(rondo.id, 10)).toEqual([rondoMade]);

    expect(asked).toEqual([
      `/api/v1/teams/${rondo.id}/members?limit=100`,
      `/api/v1/teams/${rondo.id}/activities?limit=10`,
    ]);
  });

  it('is a page that is not there for someone who left the team meanwhile', async () => {
    answer = { status: 404, body: { code: 'team.not_found' } };

    await expect(membersOf(rondo.id)).rejects.toHaveProperty('digest', noSuchPage);
    await expect(activitiesOf(rondo.id, 10)).rejects.toHaveProperty('digest', noSuchPage);
  });
});

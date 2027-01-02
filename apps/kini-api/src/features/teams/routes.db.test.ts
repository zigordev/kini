import { readFileSync } from 'node:fs';
import { encodeCursor } from '@zigordev/api';
import { expectProblem } from '@zigordev/test/app';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { whileOpen } from '../../../test/locks.ts';
import { type Call, type Method, useSignedInApp } from '../../../test/signed-in.ts';
import { heard, useStreams } from '../../../test/streams.ts';
import { idOf, type List, makeTeam, putInTeams, read } from '../../../test/teams.ts';
import { activities, memberships, teams, users } from '../../db/schema.ts';
import { documentFile } from '../../openapi.ts';
import { deleteAccountOf } from '../account/deletion.ts';
import { lockPerson } from './lock.ts';
import { teamsRepository } from './repository.ts';
import type { Team, TeamActivity, TeamMember } from './schemas.ts';

const { server, logs, nobody, callWith, headersOf, signIn } = useSignedInApp();
const openStream = useStreams(server);
const missing = '0190d4c2-0000-7000-8000-000000000000';
const { paths } = JSON.parse(readFileSync(documentFile, 'utf8')) as {
  readonly paths: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
};
const routes = Object.entries(paths)
  .filter(([path]) => path.startsWith('/api/v1/teams'))
  .flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => [method.toUpperCase() as Method, path] as const)
  );
const routesOfOneTeam = routes.filter(([, path]) => path.startsWith('/api/v1/teams/{teamId}'));
let ane: Call;
let maite: Call;

beforeAll(async () => {
  ane = await signIn('ane@example.com', 'Ane L.');
  maite = await signIn('maite@example.com', 'Maite R.');
});

afterEach(async () => {
  await server.app.db.delete(teams);
});

async function join(person: Call, team: Team): Promise<string> {
  const userId = await idOf(person);
  const createdAt = new Date(Date.parse(team.createdAt) + 60_000);
  await server.app.db
    .insert(memberships)
    .values({ teamId: team.id, userId, role: 'member', createdAt });
  return createdAt.toISOString();
}

function pointersOf(problem: { readonly params: Readonly<Record<string, unknown>> }): string[] {
  return (problem.params.errors as { pointer: string }[]).map((error) => error.pointer);
}

describe('who reaches the teams', () => {
  it('is asked on every route that the API has for them', () => {
    expect(routes).toContainEqual(['POST', '/api/v1/teams']);
    expect(routesOfOneTeam).toContainEqual(['GET', '/api/v1/teams/{teamId}']);
  });

  it.each(routes)('%s %s answers 401 to nobody', async (method, path) => {
    expectProblem(await nobody(method, path.replace('{teamId}', missing)), {
      status: 401,
      code: 'auth.unauthenticated',
    });
  });

  it.each(routesOfOneTeam)(
    '%s %s answers 404 to anyone but its members, as for a team that is not there',
    async (method, path) => {
      const team = await makeTeam(ane);
      await makeTeam(maite, 'Her own');
      const ask = (person: Call, teamId: string) =>
        person(method, path.replace('{teamId}', teamId));

      expect((await ask(ane, team.id)).statusCode).toBe(200);
      for (const teamId of [team.id, missing]) {
        const problem = expectProblem(await ask(maite, teamId), {
          status: 404,
          code: 'team.not_found',
        });
        expect(problem.params).toEqual({ teamId });
      }
      expectProblem(await ask(ane, 'el-rondo'), { status: 400, code: 'request.invalid' });
    }
  );
});

describe('POST /api/v1/teams', () => {
  it('makes a team whose maker is its owner, with the first line of its activity', async () => {
    const response = await ane('POST', '/api/v1/teams', { name: ' Peña El Rondo ' });

    expect(response.statusCode).toBe(201);
    const team = response.json() as Team;
    expect(team).toEqual({
      id: expect.any(String),
      shortId: expect.stringMatching(/^[2-9b-z]{8}$/),
      name: 'Peña El Rondo',
      memberCount: 1,
      role: 'owner',
      joinedAt: team.createdAt,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      updatedAt: team.createdAt,
    });
    expect(response.headers.location).toBe(`/api/v1/teams/${team.id}`);
    expect(await read<Team>(ane, `/api/v1/teams/${team.id}`)).toEqual(team);
    expect(await read<List<TeamMember>>(ane, `/api/v1/teams/${team.id}/members`)).toEqual({
      items: [
        {
          id: expect.any(String),
          name: 'Ane L.',
          you: true,
          role: 'owner',
          joinedAt: team.createdAt,
        },
      ],
    });
    expect(await read<List<TeamActivity>>(ane, `/api/v1/teams/${team.id}/activities`)).toEqual({
      items: [
        { id: expect.any(String), kind: 'team_made', by: 'Ane L.', createdAt: team.createdAt },
      ],
    });
  });

  it('logs the team by its id, and never its name', async () => {
    const team = await makeTeam(ane, 'Los García');

    expect(logs.find('team.created')).toContainEqual(expect.objectContaining({ teamId: team.id }));
    expect(JSON.stringify(logs.find('team.created'))).not.toContain('García');
  });

  it.each([
    [{ name: ' ', prize: 100 }, ['/name', '/prize']],
    [{ name: 'x'.repeat(51) }, ['/name']],
    [{}, ['/name']],
  ])('answers 400 and names every invalid field (%#)', async (body, fields) => {
    const problem = expectProblem(await ane('POST', '/api/v1/teams', body), {
      status: 400,
      code: 'request.invalid',
    });

    expect(pointersOf(problem).sort()).toEqual(fields);
  });

  it('answers 409 to a person who is in 50 teams', async () => {
    await putInTeams(server.app, await idOf(ane), 50);

    const problem = expectProblem(await ane('POST', '/api/v1/teams', { name: 'One more' }), {
      status: 409,
      code: 'team.too_many',
    });

    expect(problem.params).toEqual({ most: 50 });
    expect((await read<List<Team>>(ane, '/api/v1/teams?limit=100')).items).toHaveLength(50);
    expect((await makeTeam(maite)).role).toBe('owner');
  });

  it('counts right when a person makes many at the same moment', async () => {
    await putInTeams(server.app, await idOf(ane), 48);

    const answers = await Promise.all(
      ['A', 'B', 'C', 'D', 'E'].map((name) => ane('POST', '/api/v1/teams', { name }))
    );

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([201, 201, 409, 409, 409]);
    expect((await read<List<Team>>(ane, '/api/v1/teams?limit=100')).items).toHaveLength(50);
  });
});

describe('the short id of a team', () => {
  it('is another one when the first is taken, and nothing is made when none is free', async () => {
    const userId = await idOf(ane);
    const ids = ['first', 'first', 'second'];
    const repository = teamsRepository(server.app.db, () => ids.shift() ?? 'first');
    const make = () => repository.create({ name: 'Peña El Rondo' }, userId, () => undefined);

    const [first, second] = [await make(), await make()];

    expect(await repository.find(first, userId)).toMatchObject({ shortId: 'first' });
    expect(await repository.find(second, userId)).toMatchObject({ shortId: 'second' });
    await expect(make()).rejects.toThrow('No free short id');
    expect(await server.app.db.$count(teams)).toBe(2);
  });
});

describe('the owner of a team', () => {
  it('is one person, and the database refuses a second one', async () => {
    const team = await makeTeam(ane);
    const userId = await idOf(maite);

    const second = server.app.db
      .insert(memberships)
      .values({ teamId: team.id, userId, role: 'owner' });

    await expect(second).rejects.toMatchObject({
      cause: { constraint: 'memberships_team_id_owner_key' },
    });
  });
});

describe('GET /api/v1/teams/{teamId}', () => {
  it('says to each member what they are in it, and since when', async () => {
    const team = await makeTeam(ane);
    const joinedAt = await join(maite, team);

    expect(await read<Team>(maite, `/api/v1/teams/${team.id}`)).toEqual({
      ...team,
      memberCount: 2,
      role: 'member',
      joinedAt,
    });
    expect(await read<Team>(ane, `/api/v1/teams/${team.id}`)).toEqual({ ...team, memberCount: 2 });
  });
});

describe('the live updates of a person', () => {
  it('tell them about a new team of theirs, and nobody else', async () => {
    const headers = await headersOf('gorka@example.com', 'Gorka P.');
    const gorka = callWith(headers);
    const stream = await openStream(headers);
    const other = await openStream(await headersOf('iker@example.com', 'Iker S.'));

    const team = await makeTeam(gorka);
    const [news] = await heard(stream, 1);

    expect(JSON.parse(news as string)).toEqual({
      channel: `person:${await idOf(gorka)}`,
      changes: [{ type: 'team.created', id: team.id }],
    });
    expect(other.status).toBe(200);
    expect(other.news()).toEqual([]);
  });

  it('say nothing about a team that was not made in the end', async () => {
    const { db } = server.app;
    const headers = await headersOf('jone@example.com', 'Jone A.');
    const jone = callWith(headers);
    const stream = await openStream(headers);
    await db.execute(
      sql`CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''refused''; END'`
    );
    await db.execute(
      sql`CREATE CONSTRAINT TRIGGER refuse_at_the_end AFTER INSERT ON teams DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION refuse()`
    );
    try {
      const refused = await jone('POST', '/api/v1/teams', { name: 'Refused' });
      expect(refused.statusCode).toBe(500);
    } finally {
      await db.execute(sql`DROP FUNCTION refuse() CASCADE`);
    }

    const team = await makeTeam(jone);
    const [news] = await heard(stream, 1);

    expect(JSON.parse(news as string)).toMatchObject({
      changes: [{ type: 'team.created', id: team.id }],
    });
  });

  it('are for nobody else than a person who is signed in', async () => {
    expectProblem(await nobody('GET', '/api/v1/live'), {
      status: 401,
      code: 'auth.unauthenticated',
    });
  });
});

describe('GET /api/v1/teams', () => {
  it('lists the teams of the person, the last one joined first, a page at a time', async () => {
    const first = await makeTeam(ane, 'First');
    const second = await makeTeam(maite, 'Second');
    const third = await makeTeam(ane, 'Third');
    await makeTeam(maite, 'Not hers');
    const joinedAt = await join(ane, second);

    const page = await read<List<Team>>(ane, '/api/v1/teams?limit=2');
    const rest = await read<List<Team>>(ane, `/api/v1/teams?limit=2&cursor=${page.nextCursor}`);

    expect(page.items).toEqual([
      {
        ...second,
        memberCount: 2,
        role: 'member',
        joinedAt,
      },
      third,
    ]);
    expect(rest).toEqual({ items: [first] });
  });

  it('loses none when the person joined several at the same moment', async () => {
    const userId = await idOf(maite);
    const createdAt = new Date();
    const made = [await makeTeam(ane, 'A'), await makeTeam(ane, 'B'), await makeTeam(ane, 'C')];
    for (const { id: teamId } of made.toReversed()) {
      await server.app.db.insert(memberships).values({ teamId, userId, role: 'member', createdAt });
    }

    const page = await read<List<Team>>(maite, '/api/v1/teams?limit=2');
    const rest = await read<List<Team>>(maite, `/api/v1/teams?limit=2&cursor=${page.nextCursor}`);

    expect([...page.items, ...rest.items].map(({ name }) => name)).toEqual(['C', 'B', 'A']);
  });

  it('is empty for a person who is in none', async () => {
    await makeTeam(ane);

    expect(await read<List<Team>>(maite, '/api/v1/teams')).toEqual({ items: [] });
  });
});

describe('GET /api/v1/teams/{teamId}/members', () => {
  it('lists whoever came first at the top, a page at a time, and never an address', async () => {
    const team = await makeTeam(ane);
    const joinedAt = await join(maite, team);
    await makeTeam(maite, 'Her own');
    const url = `/api/v1/teams/${team.id}/members?limit=1`;

    const page = await read<List<TeamMember>>(maite, url);
    const rest = await maite('GET', `${url}&cursor=${page.nextCursor}`);

    expect(page.items).toMatchObject([{ name: 'Ane L.', you: false, role: 'owner' }]);
    expect(rest.json()).toEqual({
      items: [
        {
          id: expect.any(String),
          name: 'Maite R.',
          you: true,
          role: 'member',
          joinedAt,
        },
      ],
    });
    expect(rest.body).not.toContain('example.com');
  });
});

describe('GET /api/v1/teams/{teamId}/activities', () => {
  it('lists the newest first, a page at a time, also when lines share their moment', async () => {
    const { db } = server.app;
    const team = await makeTeam(ane);
    await makeTeam(ane, 'Another');
    const made = (await read<List<TeamActivity>>(ane, `/api/v1/teams/${team.id}/activities`)).items;
    const later = new Date(Date.parse(team.createdAt) + 60_000);
    const lines = [maite, maite, ane].map(async (person) => ({
      teamId: team.id,
      kind: 'team_made' as const,
      actorId: await idOf(person),
      createdAt: later,
    }));
    const added = await db
      .insert(activities)
      .values(await Promise.all(lines))
      .returning();
    const url = `/api/v1/teams/${team.id}/activities?limit=2`;

    const page = await read<List<TeamActivity>>(ane, url);
    const rest = await read<List<TeamActivity>>(ane, `${url}&cursor=${page.nextCursor}`);

    const newest = added.map(({ id }) => id).sort();
    expect([...page.items, ...rest.items].map(({ id }) => id)).toEqual([
      ...newest.reverse(),
      ...made.map(({ id }) => id),
    ]);
    expect(page.items).toHaveLength(2);
    expect(rest).not.toHaveProperty('nextCursor');
  });

  it('leaves out a line that only a newer version of the app knows', async () => {
    const { db } = server.app;
    const team = await makeTeam(ane);
    await db.execute(sql`ALTER TABLE activities DROP CONSTRAINT activities_kind_known`);
    await db.execute(
      sql`INSERT INTO activities (team_id, kind) VALUES (${team.id}::uuid, 'from_a_newer_version')`
    );

    const { items } = await read<List<TeamActivity>>(ane, `/api/v1/teams/${team.id}/activities`);

    expect(items.map(({ kind }) => kind)).toEqual(['team_made']);
  });
});

describe('a cursor that somebody made by hand', () => {
  it.each([
    ['', '-joinedAt'],
    ['/members', 'joinedAt'],
    ['/activities', '-createdAt'],
  ])('answers 400 on the list /teams%s, and never 500', async (list, sort) => {
    const team = await makeTeam(ane);
    const url = list === '' ? '/api/v1/teams' : `/api/v1/teams/${team.id}${list}`;

    for (const cursor of ['x', encodeCursor(sort, ['yesterday', 'nobody'])]) {
      expectProblem(await ane('GET', `${url}?cursor=${cursor}`), {
        status: 400,
        code: 'request.invalid',
      });
    }
  });
});

describe('an account that goes', () => {
  const refused = { cause: { constraint: 'memberships_user_id_users_id_fk' } };
  const namesLeft = async () => {
    const left = await server.app.db.select({ name: teams.name }).from(teams);
    return left.map(({ name }) => name).sort();
  };

  it('takes along the teams with nobody else in them, and leaves the others', async () => {
    const { db } = server.app;
    const mary = await signIn('mary@example.com', 'Mary W.');
    const userId = await idOf(mary);
    const alone = await makeTeam(mary, 'Alone');
    await makeTeam(maite, 'Not hers');

    expect(await deleteAccountOf(db, userId)).toEqual([alone.id]);

    expect(await namesLeft()).toEqual(['Not hers']);
    expect(await db.$count(users, eq(users.id, userId))).toBe(0);
  });

  it('stays with every team of theirs while somebody else is in one', async () => {
    const userId = await idOf(ane);
    await makeTeam(ane, 'Alone');
    await join(maite, await makeTeam(ane, 'Shared'));

    await expect(deleteAccountOf(server.app.db, userId)).rejects.toMatchObject(refused);

    expect(await namesLeft()).toEqual(['Alone', 'Shared']);
    expect((await read<List<Team>>(ane, '/api/v1/teams')).items).toHaveLength(2);
  });

  it('never takes along a team that somebody else joins at the same moment', async () => {
    const { db } = server.app;
    const team = await makeTeam(ane, 'Joined in the last moment');
    const [anesId, teamId, maitesId] = [await idOf(ane), team.id, await idOf(maite)];

    const [answer] = await whileOpen(server.app, {
      before: (tx) => tx.insert(memberships).values({ teamId, userId: maitesId, role: 'member' }),
      calls: [() => deleteAccountOf(db, anesId).catch((error: unknown) => error)],
    });

    expect(answer).toMatchObject(refused);
    expect(await read<Team>(maite, `/api/v1/teams/${teamId}`)).toMatchObject({ memberCount: 2 });
  });

  it.each(['the account', 'the team'])(
    'leaves no team behind when they make one at the same moment, and %s comes first',
    async (first) => {
      const { db } = server.app;
      const nora = await signIn(`nora.${first.length}@example.com`, 'Nora G.');
      const userId = await idOf(nora);
      const go = () => deleteAccountOf(db, userId);
      const make = async () => (await nora('POST', '/api/v1/teams', { name: 'Late' })).statusCode;

      const answers = await whileOpen<readonly unknown[]>(server.app, {
        before: (tx) => lockPerson(tx, userId),
        calls: first === 'the account' ? [go, make] : [make, go],
      });

      expect(answers).toEqual(first === 'the account' ? [[], 401] : [201, [expect.any(String)]]);
      expect(await namesLeft()).toEqual([]);
      expect(await db.$count(users, eq(users.id, userId))).toBe(0);
    }
  );
});

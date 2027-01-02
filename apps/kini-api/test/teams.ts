import { sql } from 'drizzle-orm';
import { expect } from 'vitest';
import type { App } from '../src/app.ts';
import type { Team } from '../src/features/teams/schemas.ts';
import type { Call } from './signed-in.ts';

export interface List<Item> {
  readonly items: Item[];
  readonly nextCursor?: string;
}

export async function read<Answer>(person: Call, url: string): Promise<Answer> {
  const response = await person('GET', url);
  expect(response.statusCode).toBe(200);
  return response.json() as Answer;
}

export async function idOf(person: Call): Promise<string> {
  return (await read<{ readonly id: string }>(person, '/api/v1/me')).id;
}

export async function makeTeam(person: Call, name = 'Peña El Rondo'): Promise<Team> {
  const response = await person('POST', '/api/v1/teams', { name });
  expect(response.statusCode).toBe(201);
  return response.json() as Team;
}

export async function putInTeams(
  { db }: Pick<App, 'db'>,
  userId: string,
  count: number
): Promise<void> {
  await db.execute(sql`
    WITH made AS (
      INSERT INTO teams (short_id, name)
      SELECT 'full-' || number, 'Team ' || number FROM generate_series(1, ${count}) AS number
      RETURNING id
    )
    INSERT INTO memberships (team_id, user_id, role)
    SELECT id, ${userId}::uuid, 'member' FROM made
  `);
}

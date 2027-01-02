import { afterCursor, type CursorValue, keysetOrder, type SortDirection } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { and, asc, eq, inArray, ne, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activities, activityKinds, memberships, teams, users } from '../../db/schema.ts';
import { tellPerson } from './live.ts';
import { lockPerson } from './lock.ts';
import type { CreateTeam } from './schemas.ts';
import { type NewShortId, newShortId } from './short-id.ts';

export interface Listing {
  readonly direction: SortDirection;
  readonly after: readonly CursorValue[] | undefined;
  readonly limit: number;
}

const tries = 5;
const others = alias(memberships, 'others');

function teamRows(db: Database) {
  return db
    .select({
      id: teams.id,
      shortId: teams.shortId,
      name: teams.name,
      memberCount: db.$count(memberships, eq(memberships.teamId, teams.id)),
      role: memberships.role,
      joinedAt: memberships.createdAt,
      createdAt: teams.createdAt,
      updatedAt: teams.updatedAt,
    })
    .from(memberships)
    .innerJoin(teams, eq(teams.id, memberships.teamId));
}

export function teamsRepository(db: Database, shortId: NewShortId = newShortId) {
  async function insertTeam(tx: Database, { name }: CreateTeam): Promise<string> {
    for (let left = tries; left > 0; left -= 1) {
      const [made] = await tx
        .insert(teams)
        .values({ name, shortId: shortId() })
        .onConflictDoNothing({ target: teams.shortId })
        .returning({ id: teams.id });
      if (made !== undefined) {
        return made.id;
      }
    }
    throw new Error(`No free short id was found in ${tries} tries`);
  }

  return {
    async list(userId: string, { direction, after, limit }: Listing) {
      const columns = [memberships.createdAt, teams.id] as const;
      return teamRows(db)
        .where(and(eq(memberships.userId, userId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async find(teamId: string, userId: string) {
      const [team] = await teamRows(db).where(
        and(eq(teams.id, teamId), eq(memberships.userId, userId))
      );
      return team;
    },
    async create(
      team: CreateTeam,
      userId: string,
      checkTeams: (teamsOfPerson: number) => void
    ): Promise<string> {
      return db.transaction(async (tx) => {
        await lockPerson(tx, userId);
        checkTeams(await tx.$count(memberships, eq(memberships.userId, userId)));
        const teamId = await insertTeam(tx, team);
        await tx.insert(memberships).values({ teamId, userId, role: 'owner' });
        await tx.insert(activities).values({ teamId, kind: 'team_made', actorId: userId });
        await tellPerson(tx, userId, 'team.created', teamId);
        return teamId;
      });
    },
    async members(teamId: string, userId: string, { direction, after, limit }: Listing) {
      const columns = [memberships.createdAt, memberships.id] as const;
      return db
        .select({
          id: memberships.id,
          name: users.name,
          you: sql<boolean>`${memberships.userId} = ${userId}`,
          role: memberships.role,
          joinedAt: memberships.createdAt,
        })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(and(eq(memberships.teamId, teamId), afterCursor(columns, direction, after)))
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
    async activities(teamId: string, { direction, after, limit }: Listing) {
      const columns = [activities.createdAt, activities.id] as const;
      return db
        .select({
          id: activities.id,
          kind: activities.kind,
          by: users.name,
          createdAt: activities.createdAt,
        })
        .from(activities)
        .leftJoin(users, eq(users.id, activities.actorId))
        .where(
          and(
            eq(activities.teamId, teamId),
            inArray(activities.kind, activityKinds),
            afterCursor(columns, direction, after)
          )
        )
        .orderBy(...keysetOrder(columns, direction))
        .limit(limit + 1);
    },
  };
}

export async function deleteTeamsOnlyOf(tx: Database, userId: string): Promise<string[]> {
  const joined = tx
    .select({ id: memberships.teamId })
    .from(memberships)
    .where(eq(memberships.userId, userId));
  const theirs = inArray(teams.id, joined);
  await tx.select({ id: teams.id }).from(teams).where(theirs).orderBy(asc(teams.id)).for('update');
  const somebodyElse = tx
    .select({ id: others.id })
    .from(others)
    .where(and(eq(others.teamId, teams.id), ne(others.userId, userId)));
  const deleted = await tx
    .delete(teams)
    .where(and(theirs, notExists(somebodyElse)))
    .returning({ id: teams.id });
  return deleted.map(({ id }) => id);
}

export type TeamsRepository = ReturnType<typeof teamsRepository>;
export type TeamRow = Awaited<ReturnType<TeamsRepository['list']>>[number];
export type TeamMemberRow = Awaited<ReturnType<TeamsRepository['members']>>[number];
export type TeamActivityRow = Awaited<ReturnType<TeamsRepository['activities']>>[number];

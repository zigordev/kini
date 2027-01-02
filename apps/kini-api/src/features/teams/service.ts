import { conflict, decodeCursor, type Page, pageOf, parseSort } from '@zigordev/api';
import { noTeam } from './membership.ts';
import type {
  Listing,
  TeamActivityRow,
  TeamMemberRow,
  TeamRow,
  TeamsRepository,
} from './repository.ts';
import {
  type CreateTeam,
  mostTeams,
  type Team,
  type TeamActivity,
  type TeamMember,
} from './schemas.ts';

interface ListQuery {
  readonly sort: string;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

function toTeam(row: TeamRow): Team {
  return {
    ...row,
    joinedAt: row.joinedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toMember(row: TeamMemberRow): TeamMember {
  return { ...row, joinedAt: row.joinedAt.toISOString() };
}

function toActivity(row: TeamActivityRow): TeamActivity {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function checkTeams(teamsOfPerson: number): void {
  if (teamsOfPerson >= mostTeams) {
    throw conflict('team.too_many', `One person can be in ${mostTeams} teams at most.`, {
      most: mostTeams,
    });
  }
}

async function pageFrom<Row, Item extends { readonly id: string }>(
  query: ListQuery,
  read: (listing: Listing) => Promise<Row[]>,
  toItem: (row: Row) => Item,
  momentOf: (item: Item) => string
): Promise<Page<Item>> {
  const rows = await read({
    direction: parseSort(query.sort).direction,
    after: query.cursor === undefined ? undefined : decodeCursor(query.cursor, query.sort, 2),
    limit: query.limit,
  });
  return pageOf(rows.map(toItem), query.limit, query.sort, (item) => [momentOf(item), item.id]);
}

export function teamsService(repository: TeamsRepository) {
  async function get(teamId: string, userId: string): Promise<Team> {
    const row = await repository.find(teamId, userId);
    if (row === undefined) {
      throw noTeam(teamId);
    }
    return toTeam(row);
  }

  return {
    get,
    async list(query: ListQuery, userId: string): Promise<Page<Team>> {
      return pageFrom(
        query,
        (listing) => repository.list(userId, listing),
        toTeam,
        (team) => team.joinedAt
      );
    },
    async create(team: CreateTeam, userId: string): Promise<Team> {
      return get(await repository.create(team, userId, checkTeams), userId);
    },
    async members(query: ListQuery, teamId: string, userId: string): Promise<Page<TeamMember>> {
      return pageFrom(
        query,
        (listing) => repository.members(teamId, userId, listing),
        toMember,
        (member) => member.joinedAt
      );
    },
    async activities(query: ListQuery, teamId: string): Promise<Page<TeamActivity>> {
      return pageFrom(
        query,
        (listing) => repository.activities(teamId, listing),
        toActivity,
        (activity) => activity.createdAt
      );
    },
  };
}

export type TeamsService = ReturnType<typeof teamsService>;

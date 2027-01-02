import { notFound } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { and, eq } from 'drizzle-orm';
import type { preHandlerAsyncHookHandler } from 'fastify';
import { memberships } from '../../db/schema.ts';
import type { TeamParams } from './schemas.ts';

export function noTeam(teamId: string): Error {
  return notFound('team.not_found', 'No team of yours has this id.', { teamId });
}

export function onlyMembers(db: Database): preHandlerAsyncHookHandler {
  return async (request) => {
    const { teamId } = request.params as TeamParams;
    const own = and(eq(memberships.teamId, teamId), eq(memberships.userId, userOf(request).id));
    if ((await db.$count(memberships, own)) === 0) {
      throw noTeam(teamId);
    }
  };
}

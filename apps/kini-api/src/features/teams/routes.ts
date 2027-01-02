import { type ApiPlugin, problemResponses } from '@zigordev/api';
import { userOf } from '@zigordev/auth/fastify';
import type { Database } from '@zigordev/events';
import { onlyMembers } from './membership.ts';
import { teamsRepository } from './repository.ts';
import {
  createTeamBody,
  listTeamActivitiesQuery,
  listTeamMembersQuery,
  listTeamsQuery,
  mostTeams,
  teamActivitiesPage,
  teamMembersPage,
  teamParams,
  teamSchema,
  teamsPage,
} from './schemas.ts';
import { type TeamsService, teamsService } from './service.ts';

export interface TeamsOptions {
  readonly db: Database;
}

interface OneTeamOptions extends TeamsOptions {
  readonly service: TeamsService;
}

const tags = ['teams'];
const forMembers =
  'Only a member reaches a team: anyone else gets the 404 of a team that is not there.';

const oneTeam: ApiPlugin<OneTeamOptions> = async (app, { db, service }) => {
  app.addHook('preHandler', onlyMembers(db));

  app.get(
    '',
    {
      schema: {
        summary: 'Get one team',
        description: forMembers,
        tags,
        operationId: 'getTeam',
        params: teamParams,
        response: { 200: teamSchema, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.get(request.params.teamId, userOf(request).id)
  );

  app.get(
    '/members',
    {
      schema: {
        summary: 'List the members of a team',
        description: `Everyone in the team, whoever came first at the top. ${forMembers}`,
        tags,
        operationId: 'listTeamMembers',
        params: teamParams,
        querystring: listTeamMembersQuery,
        response: { 200: teamMembersPage, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.members(request.query, request.params.teamId, userOf(request).id)
  );

  app.get(
    '/activities',
    {
      schema: {
        summary: 'List what happened in a team',
        description: `Everything that happened in the team, the newest first. Only the app writes this list. ${forMembers}`,
        tags,
        operationId: 'listTeamActivities',
        params: teamParams,
        querystring: listTeamActivitiesQuery,
        response: { 200: teamActivitiesPage, ...problemResponses(400, 401, 404) },
      },
    },
    async (request) => service.activities(request.query, request.params.teamId)
  );
};

export const teams: ApiPlugin<TeamsOptions> = async (app, { db }) => {
  const service = teamsService(teamsRepository(db));

  app.get(
    '',
    {
      schema: {
        summary: 'List your teams',
        description: 'The teams of the person who is signed in, the last one they joined first.',
        tags,
        operationId: 'listTeams',
        querystring: listTeamsQuery,
        response: { 200: teamsPage, ...problemResponses(400, 401) },
      },
    },
    async (request) => service.list(request.query, userOf(request).id)
  );

  app.post(
    '',
    {
      schema: {
        summary: 'Make a team',
        description: `The person who makes it is its owner. One person can be in ${mostTeams} teams at most.`,
        tags,
        operationId: 'createTeam',
        body: createTeamBody,
        response: { 201: teamSchema, ...problemResponses(400, 401, 409) },
      },
    },
    async (request, reply) => {
      const team = await service.create(request.body, userOf(request).id);
      request.log.info({ event: 'team.created', teamId: team.id });
      return reply.code(201).header('location', `/api/v1/teams/${team.id}`).send(team);
    }
  );

  await app.register(oneTeam, { prefix: '/:teamId', db, service });
};

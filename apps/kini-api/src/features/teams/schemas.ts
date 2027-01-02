import { listQuery, pageSchema } from '@zigordev/api';
import * as z from 'zod';
import { activityKinds, teamRoles } from '../../db/schema.ts';

export const mostTeams = 50;

export const teamSchema = z.object({
  id: z.uuid(),
  shortId: z.string().describe('Names the team in the address of its pages, such as k7qp4dxm'),
  name: z.string(),
  memberCount: z.int().positive(),
  role: z.enum(teamRoles).describe('What the person who asks is in this team'),
  joinedAt: z.iso.datetime().describe('Since when the person who asks is in it'),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Team = z.output<typeof teamSchema>;

export const teamMemberSchema = z.object({
  id: z.uuid().describe('Names the person in this team only'),
  name: z.string(),
  you: z.boolean().describe('Whether this is the person who asks'),
  role: z.enum(teamRoles),
  joinedAt: z.iso.datetime(),
});

export type TeamMember = z.output<typeof teamMemberSchema>;

export const teamActivitySchema = z.object({
  id: z.uuid(),
  kind: z.enum(activityKinds),
  by: z.string().nullable().describe('The name of who did it, or null once that account is gone'),
  createdAt: z.iso.datetime(),
});

export type TeamActivity = z.output<typeof teamActivitySchema>;

export const teamParams = z.strictObject({ teamId: z.uuid() });

export type TeamParams = z.output<typeof teamParams>;

export const createTeamBody = z.strictObject({ name: z.string().trim().min(1).max(50) });

export type CreateTeam = z.output<typeof createTeamBody>;

export const listTeamsQuery = listQuery({
  filters: {},
  sort: ['joinedAt'],
  defaultSort: '-joinedAt',
});

export const listTeamMembersQuery = listQuery({
  filters: {},
  sort: ['joinedAt'],
  defaultSort: 'joinedAt',
});

export const listTeamActivitiesQuery = listQuery({
  filters: {},
  sort: ['createdAt'],
  defaultSort: '-createdAt',
});

export const teamsPage = pageSchema(teamSchema);
export const teamMembersPage = pageSchema(teamMemberSchema);
export const teamActivitiesPage = pageSchema(teamActivitySchema);

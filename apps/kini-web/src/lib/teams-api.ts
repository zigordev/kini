import { notFound } from 'next/navigation';
import { cache } from 'react';
import { found } from './answers.ts';
import { requireUser, signedInUser } from './auth.ts';
import { getLogger } from './logger.ts';
import { serverApi } from './server-api.ts';
import { type Team, type TeamActivity, type TeamMember, teamPath } from './teams.ts';

const most = 100;

export const myTeams = cache(async (): Promise<Team[]> => {
  const api = await serverApi();
  const query = { limit: most };
  return found(await api.GET('/api/v1/teams', { params: { query } }), 'the teams').items;
});

export async function signedInTeams(): Promise<Team[]> {
  if ((await signedInUser()) === null) {
    return [];
  }
  try {
    return await myTeams();
  } catch (error) {
    getLogger().warn({ event: 'api.unreachable', error });
    return [];
  }
}

export async function requireTeam(shortId: string, place = ''): Promise<Team> {
  await requireUser(teamPath(encodeURIComponent(shortId), place));
  return (await myTeams()).find((team) => team.shortId === shortId) ?? notFound();
}

export async function membersOf(teamId: string): Promise<TeamMember[]> {
  const api = await serverApi();
  const params = { path: { teamId }, query: { limit: most } };
  return found(await api.GET('/api/v1/teams/{teamId}/members', { params }), 'the members').items;
}

export async function activitiesOf(teamId: string, limit: number): Promise<TeamActivity[]> {
  const api = await serverApi();
  const params = { path: { teamId }, query: { limit } };
  const answer = await api.GET('/api/v1/teams/{teamId}/activities', { params });
  return found(answer, 'the activity').items;
}

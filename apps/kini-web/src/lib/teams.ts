import type { operations } from 'kini-api-client';
import type { AnswerOf } from './answers.ts';

export type Team = AnswerOf<operations['listTeams']>['items'][number];
export type TeamMember = AnswerOf<operations['listTeamMembers']>['items'][number];
export type TeamActivity = AnswerOf<operations['listTeamActivities']>['items'][number];

export const longestTeamName = 50;

export const lastTeamCookie = 'kini.last-team';

export function teamPath(shortId: string, place = ''): string {
  return `/p/${shortId}${place}`;
}

export function shortIdIn(pathname: string): string | undefined {
  return /^\/p\/([^/]+)/.exec(pathname)?.[1];
}

export function lastUsed(own: readonly string[], used: string | undefined): string | undefined {
  return used !== undefined && own.includes(used) ? used : own[0];
}

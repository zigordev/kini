'use client';

import { teamPath } from '../../../lib/teams.ts';
import { HomeLink } from '../bar.tsx';
import { useCurrentTeam } from './current-team.client.tsx';

export function OwnHome() {
  const team = useCurrentTeam();
  return team === undefined ? <HomeLink href="/teams" /> : <HomeLink href={teamPath(team)} short />;
}

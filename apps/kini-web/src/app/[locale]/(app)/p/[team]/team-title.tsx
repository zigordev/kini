import type { Team } from '../../../../../lib/teams.ts';
import { PageTitle } from '../../../page-title.tsx';

export interface TeamTitleProps {
  readonly team: Pick<Team, 'name'>;
  readonly place: string;
}

export function TeamTitle({ team, place }: TeamTitleProps) {
  return <PageTitle>{`${place} · ${team.name}`}</PageTitle>;
}

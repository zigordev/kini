import { PageHeader } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { Team } from '../../../../../../lib/teams.ts';
import { useDays } from './days.ts';

export interface TeamHeaderProps {
  readonly team: Pick<Team, 'name' | 'memberCount' | 'createdAt'>;
}

export function TeamHeader({ team }: TeamHeaderProps) {
  const t = useTranslations('team');
  const teams = useTranslations('teams');
  const { monthOf } = useDays();
  const members = teams('members', { count: team.memberCount });
  return (
    <PageHeader label={t('since', { members, month: monthOf(team.createdAt) })} title={team.name} />
  );
}

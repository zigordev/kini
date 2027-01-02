import { EmptyState, Icon, type IconName, PageHeader } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { Team } from '../../../../../lib/teams.ts';
import { TeamTitle } from './team-title.tsx';

export interface EmptyPlaceProps {
  readonly team: Pick<Team, 'name'>;
  readonly place: string;
  readonly icon: IconName;
  readonly text: string;
}

export function EmptyPlace({ team, place, icon, text }: EmptyPlaceProps) {
  const t = useTranslations('places');
  return (
    <>
      <TeamTitle team={team} place={place} />
      <PageHeader label={team.name} title={place} />
      <EmptyState
        icon={<Icon name={icon} />}
        title={<h2>{t('emptyTitle')}</h2>}
        description={text}
      />
    </>
  );
}

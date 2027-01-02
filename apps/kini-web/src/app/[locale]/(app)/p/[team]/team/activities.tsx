import { ActivityItem, ActivityList, Card } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { TeamActivity } from '../../../../../../lib/teams.ts';
import { useDays } from './days.ts';

export interface ActivitiesProps {
  readonly activities: readonly TeamActivity[];
}

export function Activities({ activities }: ActivitiesProps) {
  const t = useTranslations('team');
  const { dayOf } = useDays();

  function textOf({ kind, by }: TeamActivity): string {
    const name = by ?? t('someone');
    switch (kind) {
      case 'team_made':
        return t('made', { name });
    }
  }

  return (
    <Card title={<h2>{t('activity')}</h2>}>
      <ActivityList>
        {activities.map((activity) => (
          <ActivityItem
            key={activity.id}
            dateTime={activity.createdAt}
            time={dayOf(activity.createdAt)}
          >
            {textOf(activity)}
          </ActivityItem>
        ))}
      </ActivityList>
    </Card>
  );
}

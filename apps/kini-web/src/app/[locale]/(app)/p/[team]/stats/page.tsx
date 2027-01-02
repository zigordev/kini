import { getTranslations } from 'next-intl/server';
import { requireTeam } from '../../../../../../lib/teams-api.ts';
import { EmptyPlace } from '../empty-place.tsx';

export const dynamic = 'force-dynamic';

interface StatsProps {
  readonly params: Promise<{ readonly team: string }>;
}

export default async function Stats({ params }: StatsProps) {
  const team = await requireTeam((await params).team, '/stats');
  const nav = await getTranslations('nav');
  const t = await getTranslations('places');
  return <EmptyPlace team={team} place={nav('stats')} icon="chart-column" text={t('stats')} />;
}

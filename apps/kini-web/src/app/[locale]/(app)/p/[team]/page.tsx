import { getTranslations } from 'next-intl/server';
import { requireTeam } from '../../../../../lib/teams-api.ts';
import { EmptyPlace } from './empty-place.tsx';

export const dynamic = 'force-dynamic';

interface RoundProps {
  readonly params: Promise<{ readonly team: string }>;
}

export default async function Round({ params }: RoundProps) {
  const team = await requireTeam((await params).team);
  const nav = await getTranslations('nav');
  const t = await getTranslations('places');
  return <EmptyPlace team={team} place={nav('round')} icon="list-checks" text={t('round')} />;
}

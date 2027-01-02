import { getTranslations } from 'next-intl/server';
import { activitiesOf, membersOf, requireTeam } from '../../../../../../lib/teams-api.ts';
import page from '../../../layout.module.css';
import { TeamTitle } from '../team-title.tsx';
import { Activities } from './activities.tsx';
import { Members } from './members.tsx';
import { TeamHeader } from './team-header.tsx';

export const dynamic = 'force-dynamic';

const shownActivities = 10;

interface TeamPageProps {
  readonly params: Promise<{ readonly team: string }>;
}

export default async function TeamPage({ params }: TeamPageProps) {
  const team = await requireTeam((await params).team, '/team');
  const [members, activities] = await Promise.all([
    membersOf(team.id),
    activitiesOf(team.id, shownActivities),
  ]);
  const nav = await getTranslations('nav');
  return (
    <>
      <TeamTitle team={team} place={nav('team')} />
      <TeamHeader team={team} />
      <div className={page.columns}>
        <Members members={members} />
        <Activities activities={activities} />
      </div>
    </>
  );
}

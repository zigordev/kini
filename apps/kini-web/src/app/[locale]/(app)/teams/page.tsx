import {
  Avatar,
  Card,
  EmptyState,
  Icon,
  LinkButton,
  List,
  ListRow,
  PageHeader,
} from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '../../../../lib/auth.ts';
import { Link } from '../../../../lib/link.ts';
import { teamPath } from '../../../../lib/teams.ts';
import { myTeams } from '../../../../lib/teams-api.ts';
import { pageMetadata } from '../../page-metadata.ts';
import { LivePage } from '../live-page.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teams');
  return pageMetadata(t('title'));
}

export default async function Teams() {
  await requireUser('/teams');
  const teams = await myTeams();
  const t = await getTranslations('teams');
  const make = <LinkButton render={<Link href="/teams/new" />}>{t('make')}</LinkButton>;
  return (
    <>
      <LivePage />
      <PageHeader title={t('title')} end={teams.length === 0 ? null : make} />
      {teams.length === 0 ? (
        <EmptyState
          icon={<Icon name="users" />}
          title={t('emptyTitle')}
          description={t('emptyText')}
          actions={make}
        />
      ) : (
        <Card>
          <List>
            {teams.map((team) => (
              <ListRow
                key={team.id}
                render={<Link href={teamPath(team.shortId)} />}
                lead={<Avatar name={team.name} shape="square" />}
                title={team.name}
                detail={t('members', { count: team.memberCount })}
              />
            ))}
          </List>
        </Card>
      )}
    </>
  );
}

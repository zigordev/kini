import { PageHeader } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '../../../../../lib/auth.ts';
import { pageMetadata } from '../../../page-metadata.ts';
import { crumbs } from '../../crumbs.tsx';
import { MakeTeam } from './make-team.client.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teams');
  return pageMetadata(t('make'));
}

export default async function NewTeam() {
  await requireUser('/teams/new');
  const t = await getTranslations('teams');
  return (
    <>
      <PageHeader
        breadcrumbs={await crumbs([{ href: '/teams', label: t('title') }], t('make'))}
        title={t('make')}
      />
      <MakeTeam />
    </>
  );
}

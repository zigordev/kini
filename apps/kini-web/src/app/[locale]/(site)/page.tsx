import { Hero, LinkButton, Point, Points } from '@zigordev/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../i18n/navigation.ts';
import { signedInUser } from '../../../lib/auth.ts';
import { Link } from '../../../lib/link.ts';
import { withNext } from '../../../lib/paths.ts';
import { lastTeamCookie, lastUsed, teamPath } from '../../../lib/teams.ts';
import { myTeams } from '../../../lib/teams-api.ts';
import styles from './front.module.css';
import { Picture } from './picture.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const app = await getTranslations('app');
  const t = await getTranslations('front');
  return { title: `${app('name')} — ${t('title')}`, description: t('description') };
}

async function ownPages(): Promise<string> {
  const own = (await myTeams()).map(({ shortId }) => shortId);
  const team = lastUsed(own, (await cookies()).get(lastTeamCookie)?.value);
  return team === undefined ? '/teams' : teamPath(team);
}

export default async function Front() {
  if ((await signedInUser()) !== null) {
    redirect({ href: await ownPages(), locale: await getLocale() });
  }
  const t = await getTranslations('front');
  return (
    <div className={styles.page}>
      <Hero
        label={t('label')}
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <LinkButton render={<Link href={withNext('/sign-up', '/teams/new')} />} size="lg">
              {t('start')}
            </LinkButton>
            <LinkButton
              render={<Link href="/sign-in" />}
              size="lg"
              variant="outline"
              tone="neutral"
            >
              {t('signIn')}
            </LinkButton>
          </>
        }
        media={<Picture />}
      />
      <Points>
        <Point icon="users" title={t('matchesTitle')}>
          {t('matchesText')}
        </Point>
        <Point icon="ticket" title={t('ticketTitle')}>
          {t('ticketText')}
        </Point>
        <Point icon="chart-column" title={t('seasonTitle')}>
          {t('seasonText')}
        </Point>
      </Points>
      <p className={styles.promise}>{t('noBets')}</p>
    </div>
  );
}

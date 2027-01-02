import { Hero, LinkButton, Point, Points } from '@zigordev/ui';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '../../../i18n/navigation.ts';
import { signedInUser } from '../../../lib/auth.ts';
import { Link } from '../../../lib/link.ts';
import styles from './front.module.css';
import { Picture } from './picture.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const app = await getTranslations('app');
  const t = await getTranslations('front');
  return { title: `${app('name')} — ${t('title')}`, description: t('description') };
}

export default async function Front() {
  if ((await signedInUser()) !== null) {
    redirect({ href: '/account', locale: await getLocale() });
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
            <LinkButton render={<Link href="/sign-up" />} size="lg">
              {t('signUp')}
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

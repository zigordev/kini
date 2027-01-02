'use client';

import { AppNav, type Place } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '../../../i18n/navigation.ts';
import { Link } from '../../../lib/link.ts';
import { teamPath } from '../../../lib/teams.ts';
import { useCurrentTeam } from './current-team.client.tsx';

function link(place: Place) {
  return <Link href={place.href} />;
}

export function Navigation() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const team = useCurrentTeam();
  return team === undefined ? null : (
    <AppNav
      label={t('label')}
      places={[
        { href: teamPath(team), label: t('round'), icon: 'list-checks' },
        { href: teamPath(team, '/team'), label: t('team'), icon: 'users' },
        { href: teamPath(team, '/stats'), label: t('stats'), icon: 'chart-column' },
        { href: '/account', label: t('account'), icon: 'circle-user' },
      ]}
      pathname={pathname}
      renderLink={link}
    />
  );
}

'use client';

import { GroupSwitcher, type PageLink } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { Link } from '../../../lib/link.ts';
import { type Team, teamPath } from '../../../lib/teams.ts';
import { useCurrentTeam } from './current-team.client.tsx';

export interface TeamSwitcherProps {
  readonly teams: readonly Pick<Team, 'shortId' | 'name' | 'memberCount'>[];
}

function link({ href }: PageLink) {
  return <Link href={href} />;
}

export function TeamSwitcher({ teams }: TeamSwitcherProps) {
  const t = useTranslations('teams');
  const current = useCurrentTeam();
  return current === undefined ? null : (
    <GroupSwitcher
      label={t('switch')}
      title={t('title')}
      closeLabel={t('close')}
      groups={teams.map(({ shortId, name, memberCount }) => ({
        href: teamPath(shortId),
        label: name,
        detail: t('members', { count: memberCount }),
      }))}
      current={teamPath(current)}
      actions={[{ href: '/teams/new', label: t('make'), icon: 'plus' }]}
      renderLink={link}
    />
  );
}

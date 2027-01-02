import { Avatar, Card, List, ListRow } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import type { TeamMember } from '../../../../../../lib/teams.ts';

export interface MembersProps {
  readonly members: readonly TeamMember[];
}

export function Members({ members }: MembersProps) {
  const t = useTranslations('team');
  const roles = { owner: t('owner'), admin: t('admin'), member: t('member') };
  return (
    <Card title={<h2>{t('members')}</h2>}>
      <List>
        {members.map(({ id, name, you, role }) => (
          <ListRow
            key={id}
            lead={<Avatar name={name} />}
            title={you ? t('you', { name }) : name}
            detail={roles[role]}
          />
        ))}
      </List>
    </Card>
  );
}

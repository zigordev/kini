import { Breadcrumbs, type PageLink } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../lib/link.ts';

export async function crumbs(links: readonly PageLink[], current: string) {
  const t = await getTranslations('nav');
  return (
    <Breadcrumbs
      label={t('breadcrumbs')}
      links={links}
      current={current}
      renderLink={(link) => <Link href={link.href} />}
    />
  );
}

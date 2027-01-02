import { LinkButton } from '@zigordev/ui';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '../../lib/link.ts';
import styles from './bar.module.css';
import { Languages } from './language-selector.client.tsx';
import { Logo } from './logo.tsx';

export interface HomeLinkProps {
  readonly href?: string;
  readonly short?: boolean;
}

export function HomeLink({ href = '/', short = false }: HomeLinkProps) {
  const t = useTranslations('app');
  return (
    <LinkButton
      className={styles.home}
      render={<Link href={href} />}
      variant="ghost"
      tone="neutral"
      aria-label={t('home')}
    >
      <Logo size={24} />
      {short ? <span className={styles.notOnPhones}>{t('name')}</span> : t('name')}
    </LinkButton>
  );
}

export function LanguageChoice() {
  const locale = useLocale();
  const t = useTranslations('language');
  return <Languages locale={locale} label={t('label')} names={{ en: t('en'), es: t('es') }} />;
}

export function SignInLink() {
  const t = useTranslations('signIn');
  return (
    <LinkButton render={<Link href="/sign-in" />} variant="ghost" size="sm">
      {t('title')}
    </LinkButton>
  );
}

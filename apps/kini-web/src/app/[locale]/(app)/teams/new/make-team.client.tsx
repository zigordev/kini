'use client';

import { Alert, Button, TextField } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from '../../../../../i18n/navigation.ts';
import { problemCode } from '../../../../../lib/api-problems.ts';
import { browserApi } from '../../../../../lib/browser-api.ts';
import { useEarlyPress } from '../../../../../lib/early-press.client.ts';
import { useFieldError } from '../../../../../lib/field-errors.ts';
import { teamFields, zodResolver } from '../../../../../lib/forms.ts';
import { Link } from '../../../../../lib/link.ts';
import { longestTeamName, teamPath } from '../../../../../lib/teams.ts';
import styles from '../../../forms.module.css';

function toTeams(text: ReactNode) {
  return (
    <Link className={styles.link} href="/teams">
      {text}
    </Link>
  );
}

export function MakeTeam() {
  const t = useTranslations('teamForm');
  const fieldError = useFieldError();
  const router = useRouter();
  const create = browserApi.useMutation('post', '/api/v1/teams');
  const [making, startMaking] = useTransition();
  const [failure, setFailure] = useState<ReactNode>(null);
  const form = useForm({ resolver: zodResolver(teamFields), defaultValues: { name: '' } });

  function fail(error: unknown) {
    switch (problemCode(error)) {
      case 'auth.unauthenticated':
        router.refresh();
        break;
      case 'team.too_many':
        setFailure(t('tooMany'));
        break;
      case undefined:
      case 'AUTH_UNAVAILABLE':
        setFailure(t.rich('unknown', { link: toTeams }));
        break;
      default:
        setFailure(t('failed'));
    }
  }

  const make = form.handleSubmit((body) => {
    setFailure(null);
    startMaking(async () => {
      try {
        const team = await create.mutateAsync({ body });
        router.push(teamPath(team.shortId, '/team'));
        router.refresh();
      } catch (error) {
        fail(error);
      }
    });
  });
  const early = useEarlyPress(form, make);

  return (
    <form className={styles.form} action={early} onSubmit={make} noValidate>
      <TextField
        label={t('name')}
        description={t('nameHint')}
        maxLength={longestTeamName}
        autoComplete="off"
        error={fieldError(form.formState.errors.name?.message)}
        {...form.register('name')}
      />
      <Button type="submit" loading={making}>
        {t('make')}
      </Button>
      {failure === null ? null : <Alert tone="danger">{failure}</Alert>}
    </form>
  );
}

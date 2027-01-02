import { useQueryClient } from '@tanstack/react-query';
import { Button, PageHeader, PageSection } from '@zigordev/ui-native';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { api } from '../src/api-client.native';
import { authClient } from '../src/auth-client.native';
import { OpenStart } from '../src/navigate.native';
import {
  type Platform,
  type PushState,
  pushTextOf,
  rememberDevice,
  stopPush,
  turnOnPush,
} from '../src/push';
import { deviceMemory, pushDevice } from '../src/push-device.native';
import { forgetPerson } from '../src/query-client';
import { signInScreen } from '../src/routes';
import { Body, Screen } from '../src/screen.native';
import { useSessionView } from '../src/session-view.native';
import { signOut } from '../src/sign-in';

async function registerDevice(token: string, platform: Platform): Promise<string | undefined> {
  try {
    const { data } = await api.client.POST('/api/v1/devices', { body: { token, platform } });
    return data?.id;
  } catch {
    return undefined;
  }
}

async function removeDevice(deviceId: string): Promise<void> {
  await api.client.DELETE('/api/v1/devices/{deviceId}', { params: { path: { deviceId } } });
}

export default function Account() {
  const t = useTranslations();
  const session = authClient.useSession();
  const view = useSessionView();
  const queries = useQueryClient();
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  if (session.data === null) {
    if (leaving) {
      return <OpenStart />;
    }
    return view === 'waiting' ? <Screen /> : <Redirect href={signInScreen} />;
  }

  const { name, email } = session.data.user;

  async function turnOn() {
    setBusy(true);
    const outcome = await turnOnPush(pushDevice, registerDevice, t('push.channel'));
    await rememberDevice(deviceMemory, outcome);
    setBusy(false);
    setPush(outcome.state);
  }

  async function leave() {
    setLeaving(true);
    await stopPush(deviceMemory, removeDevice);
    forgetPerson(queries);
    await signOut(authClient);
  }

  return (
    <Screen>
      <PageHeader title={t('account.title')} description={t('account.who', { name, email })} />
      <PageSection title={t('push.title')}>
        {push === null ? null : <Body testID="push-state">{t(pushTextOf(push))}</Body>}
        {push === 'on' ? null : (
          <Button variant="soft" loading={busy} onPress={() => void turnOn()} testID="push-on">
            {t('push.turnOn')}
          </Button>
        )}
      </PageSection>
      <PageSection title={t('account.leave')}>
        <Button
          variant="outline"
          tone="neutral"
          loading={leaving}
          onPress={() => void leave()}
          testID="sign-out"
        >
          {t('account.signOut')}
        </Button>
      </PageSection>
    </Screen>
  );
}

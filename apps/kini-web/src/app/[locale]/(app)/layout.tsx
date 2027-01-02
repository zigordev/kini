import { AppShell, TopBar } from '@zigordev/ui';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { signedInUser } from '../../../lib/auth.ts';
import { modeCookie, modeFrom } from '../../../lib/mode.ts';
import { HomeLink, LanguageChoice, SignInLink } from '../bar.tsx';
import { Account } from './account-menu.client.tsx';
import styles from './layout.module.css';
import { Providers } from './providers.tsx';

export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const app = await getTranslations('app');
  const accountMenu = await getTranslations('accountMenu');
  const account = await getTranslations('account');
  const mode = modeFrom((await cookies()).get(modeCookie)?.value);
  const user = await signedInUser();
  return (
    <AppShell
      skipLinkLabel={app('skipToContent')}
      topBar={
        <TopBar
          start={<HomeLink />}
          end={
            <>
              <LanguageChoice />
              {user === null ? (
                <SignInLink />
              ) : (
                <Account
                  name={user.name}
                  email={user.email}
                  mode={mode}
                  texts={{
                    label: accountMenu('label', { name: user.name }),
                    appearance: accountMenu('appearance'),
                    modes: {
                      system: accountMenu('system'),
                      light: accountMenu('light'),
                      dark: accountMenu('dark'),
                    },
                    settings: accountMenu('settings'),
                    signOut: account('signOut'),
                  }}
                />
              )}
            </>
          }
        />
      }
    >
      <div className={styles.page}>
        <Providers>{children}</Providers>
      </div>
    </AppShell>
  );
}

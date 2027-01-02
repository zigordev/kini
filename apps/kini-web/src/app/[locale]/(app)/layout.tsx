import { AppShell, TopBar } from '@zigordev/ui';
import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { signedInUser } from '../../../lib/auth.ts';
import { modeCookie, modeFrom } from '../../../lib/mode.ts';
import { lastTeamCookie } from '../../../lib/teams.ts';
import { signedInTeams } from '../../../lib/teams-api.ts';
import { HomeLink, LanguageChoice, SignInLink } from '../bar.tsx';
import { Account } from './account-menu.client.tsx';
import { CurrentTeam } from './current-team.client.tsx';
import { DrawnAt } from './drawn-at.client.tsx';
import styles from './layout.module.css';
import { Navigation } from './navigation.client.tsx';
import { OwnHome } from './own-home.client.tsx';
import { Providers } from './providers.tsx';
import { TeamSwitcher } from './team-switcher.client.tsx';

export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const drawnAt = Date.now();
  const app = await getTranslations('app');
  const accountMenu = await getTranslations('accountMenu');
  const account = await getTranslations('account');
  const jar = await cookies();
  const mode = modeFrom(jar.get(modeCookie)?.value);
  const user = await signedInUser();
  const teams = await signedInTeams();
  return (
    <CurrentTeam own={teams.map(({ shortId }) => shortId)} last={jar.get(lastTeamCookie)?.value}>
      <AppShell
        skipLinkLabel={app('skipToContent')}
        topBar={
          <TopBar
            className={styles.bar}
            start={
              <>
                {user === null ? <HomeLink /> : <OwnHome />}
                <TeamSwitcher
                  teams={teams.map(({ shortId, name, memberCount }) => ({
                    shortId,
                    name,
                    memberCount,
                  }))}
                />
              </>
            }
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
        nav={teams.length > 0 ? <Navigation /> : null}
      >
        <div className={styles.page}>
          <Providers>
            <DrawnAt time={drawnAt}>{children}</DrawnAt>
          </Providers>
        </div>
      </AppShell>
    </CurrentTeam>
  );
}

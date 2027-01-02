'use client';

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { usePathname } from '../../../i18n/navigation.ts';
import { lastTeamCookie, lastUsed, shortIdIn } from '../../../lib/teams.ts';

const aYear = 365 * 24 * 60 * 60 * 1000;

const Current = createContext<string | undefined>(undefined);

export interface CurrentTeamProps {
  readonly own: readonly string[];
  readonly last: string | undefined;
  readonly children: ReactNode;
}

export function CurrentTeam({ own, last, children }: CurrentTeamProps) {
  const [used, setUsed] = useState(last);
  const pathname = usePathname();
  const inAddress = shortIdIn(pathname);
  const opened = own.find((shortId) => shortId === inAddress);
  const visited = opened === undefined ? undefined : pathname;
  if (opened !== undefined && opened !== used) {
    setUsed(opened);
  }

  useEffect(() => {
    const team = visited === undefined ? undefined : shortIdIn(visited);
    if (team !== undefined) {
      globalThis.cookieStore
        ?.set({
          name: lastTeamCookie,
          value: team,
          path: '/',
          sameSite: 'lax',
          expires: Date.now() + aYear,
        })
        .catch(() => undefined);
    }
  }, [visited]);

  return <Current value={lastUsed(own, used)}>{children}</Current>;
}

export function useCurrentTeam(): string | undefined {
  return useContext(Current);
}

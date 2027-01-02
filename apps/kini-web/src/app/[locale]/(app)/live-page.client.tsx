'use client';

import { useLiveUpdates } from '@zigordev/live/react';
import { useRouter } from '../../../i18n/navigation.ts';
import { useDrawnAt } from './drawn-at.client.tsx';

export function LivePage() {
  const drawnAt = useDrawnAt();
  const router = useRouter();
  const refresh = () => router.refresh();
  useLiveUpdates({ drawnAt, onChange: refresh, onResync: refresh });
  return null;
}

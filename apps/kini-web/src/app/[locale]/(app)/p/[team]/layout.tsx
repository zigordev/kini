import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LivePage } from '../../live-page.client.tsx';

export const metadata: Metadata = { title: null };

export default function TeamLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <LivePage />
      {children}
    </>
  );
}

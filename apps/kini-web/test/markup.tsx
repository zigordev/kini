import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { timeZone } from '../src/i18n/locales.ts';
import { messagesOf } from '../src/i18n/messages.ts';
import { testLocale } from './locale.ts';

export function markupOf(node: ReactNode): string {
  const locale = testLocale.current;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messagesOf(locale)} timeZone={timeZone}>
      {node}
    </NextIntlClientProvider>
  );
}

export function linksIn(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href ?? '');
}

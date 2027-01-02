import type { Page } from 'playwright';

export async function listening(page: Page, open: () => Promise<unknown>): Promise<void> {
  const live = page.waitForResponse((answer) => new URL(answer.url()).pathname === '/api/v1/live');
  await open();
  await live;
}

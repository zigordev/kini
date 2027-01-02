import type { Database } from '@zigordev/events';
import { sql } from 'drizzle-orm';
import { expect } from 'vitest';
import type { App } from '../src/app.ts';

export interface Meeting<Answers extends readonly unknown[]> {
  readonly before: (tx: Database) => Promise<unknown>;
  readonly calls: { readonly [Place in keyof Answers]: () => Promise<Answers[Place]> };
  readonly after?: (tx: Database) => Promise<unknown>;
}

async function waitingForLock({ db }: Pick<App, 'db'>): Promise<unknown> {
  const { rows } = await db.execute(
    sql`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
  );
  return rows[0]?.waiting;
}

export async function whileOpen<Answers extends readonly unknown[]>(
  app: Pick<App, 'db'>,
  { before, calls, after }: Meeting<Answers>
): Promise<Answers> {
  const started: Promise<unknown>[] = [];
  await app.db.transaction(async (tx) => {
    await before(tx);
    for (const call of calls) {
      started.push(call());
      await expect.poll(async () => waitingForLock(app), { timeout: 10_000 }).toBe(started.length);
    }
    await after?.(tx);
  });
  return (await Promise.all(started)) as unknown as Answers;
}

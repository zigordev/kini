import { unauthorized } from '@zigordev/api';
import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { users } from '../../db/schema.ts';

export async function lockPerson(tx: Database, userId: string): Promise<void> {
  const [person] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .for('no key update');
  if (person === undefined) {
    throw unauthorized();
  }
}

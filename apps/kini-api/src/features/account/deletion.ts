import type { Database } from '@zigordev/events';
import { eq } from 'drizzle-orm';
import { users } from '../../db/schema.ts';
import { lockPerson } from '../teams/lock.ts';
import { deleteTeamsOnlyOf } from '../teams/repository.ts';

export async function deleteAccountOf(db: Database, userId: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const deletedTeams = await deleteTeamsOnlyOf(tx, userId);
    await tx.delete(users).where(eq(users.id, userId));
    return deletedTeams;
  });
}

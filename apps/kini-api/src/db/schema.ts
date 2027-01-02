import { users } from '@zigordev/auth/drizzle';
import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const devicePlatforms = ['android', 'ios'] as const;

export const devices = pgTable(
  'devices',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text().notNull().unique(),
    platform: text({ enum: devicePlatforms }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('devices_platform_known', sql`${table.platform} in ('android', 'ios')`),
    index('devices_owner_id_idx').on(table.ownerId),
  ]
);

export * from '@zigordev/auth/drizzle';
export { eventsOutbox, handledEvents } from '@zigordev/events';

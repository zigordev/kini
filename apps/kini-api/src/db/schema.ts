import { users } from '@zigordev/auth/drizzle';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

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

export const teams = pgTable(
  'teams',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    shortId: text().notNull(),
    name: text().notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [unique('teams_short_id_key').on(table.shortId)]
);

export const teamRoles = ['owner', 'admin', 'member'] as const;

export const memberships = pgTable(
  'memberships',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id),
    role: text({ enum: teamRoles }).notNull(),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('memberships_role_known', sql`${table.role} in ('owner', 'admin', 'member')`),
    unique('memberships_team_id_user_id_key').on(table.teamId, table.userId),
    uniqueIndex('memberships_team_id_owner_key')
      .on(table.teamId)
      .where(sql`${table.role} = 'owner'`),
    index('memberships_user_id_idx').on(table.userId),
  ]
);

export const activityKinds = ['team_made'] as const;

export const activities = pgTable(
  'activities',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    kind: text({ enum: activityKinds }).notNull(),
    actorId: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    check('activities_kind_known', sql`${table.kind} in ('team_made')`),
    index('activities_team_id_created_at_idx').on(table.teamId, table.createdAt, table.id),
    index('activities_actor_id_idx').on(table.actorId),
  ]
);

export * from '@zigordev/auth/drizzle';
export { eventsOutbox, handledEvents } from '@zigordev/events';

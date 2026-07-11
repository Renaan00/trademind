/**
 * Database Schema Definition
 *
 * Define your database tables here using Drizzle ORM.
 *
 * IMPORTANT: Do NOT create a "users" table - user data comes from Whop.
 * Store the userId as a foreign key reference.
 *
 * @example
 * ```typescript
 * export const submissions = sqliteTable("submissions", {
 *   id: integer("id").primaryKey({ autoIncrement: true }),
 *   userId: text("user_id").notNull(),
 *   title: text("title").notNull(),
 *   createdAt: integer("created_at", { mode: "timestamp" })
 *     .notNull()
 *     .default(sql`(unixepoch())`),
 * });
 * ```
 */

import { sql } from "drizzle-orm";
import {
	blob,
	integer,
	real,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";

// Re-export for convenience in other files
export { sql, blob, integer, real, sqliteTable, text };

// Define your tables below:

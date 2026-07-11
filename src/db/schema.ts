/**
 * Database Schema Definition
 *
 * TradeMind AI Copilot — knowledge base + RAG chat over community content
 * (chat messages, forum posts, lesson transcripts, manual notes).
 */

import { sql } from 'drizzle-orm';
import { blob, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Re-export for convenience in other files
export { sql, blob, integer, real, sqliteTable, text };

/** A raw piece of knowledge ingested into the copilot (manual note, forum sync, chat sync, lesson transcript). */
export const knowledgeSources = sqliteTable('knowledge_sources', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	companyId: text('company_id').notNull(),
	title: text('title').notNull(),
	sourceType: text('source_type').notNull(), // "manual" | "forum" | "chat" | "lesson"
	content: text('content').notNull(),
	createdByUserId: text('created_by_user_id').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`),
});

/** A chunk of a knowledge source, used for retrieval. */
export const knowledgeChunks = sqliteTable('knowledge_chunks', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	sourceId: integer('source_id').notNull(),
	companyId: text('company_id').notNull(),
	chunkIndex: integer('chunk_index').notNull(),
	content: text('content').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`),
});

/** A chat conversation between a member and the copilot. */
export const conversations = sqliteTable('conversations', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	companyId: text('company_id').notNull(),
	userId: text('user_id').notNull(),
	title: text('title').notNull().default('Nova conversa'),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`),
});

/** A single message within a conversation. */
export const messages = sqliteTable('messages', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	conversationId: integer('conversation_id').notNull(),
	role: text('role').notNull(), // "user" | "assistant"
	content: text('content').notNull(),
	citationsJson: text('citations_json'), // JSON string of [{sourceId, title, snippet}]
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`),
});

/** Per-company settings, e.g. optional OpenAI API key to enable generative answers. */
export const appSettings = sqliteTable('app_settings', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	companyId: text('company_id').notNull().unique(),
	openaiApiKey: text('openai_api_key'),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`),
});

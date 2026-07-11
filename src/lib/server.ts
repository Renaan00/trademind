import { createServerFn } from '@tanstack/react-start';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { appSettings, conversations, knowledgeChunks, knowledgeSources, messages } from '@/db/schema';
import { requireUserId } from '@/lib/auth';
import { chunkText } from '@/lib/chunking';
import { CHAT_EXPERIENCE_ID, COMPANY_ID, FORUM_EXPERIENCE_ID, PRODUCT_ID } from '@/lib/config';
import { generateAnswer } from '@/lib/generation';
import { scoreChunks } from '@/lib/retrieval';
import { whop } from '@/lib/whop';

// ---------- Access control ----------

export type Role = 'admin' | 'customer' | 'no_access';

export const getMyRole = createServerFn({ method: 'GET' }).handler(async (): Promise<Role> => {
	const userId = requireUserId();
	const client = await whop();
	const bizAccess = await client.users.checkAccess(COMPANY_ID, {
		id: userId,
	});
	if (bizAccess.access_level === 'admin') return 'admin';

	const prodAccess = await client.users.checkAccess(PRODUCT_ID, {
		id: userId,
	});
	if (prodAccess.has_access) return 'customer';

	return 'no_access';
});

async function requireAdmin() {
	const userId = requireUserId();
	const client = await whop();
	const access = await client.users.checkAccess(COMPANY_ID, { id: userId });
	if (access.access_level !== 'admin') {
		throw new Error('Apenas administradores podem fazer isso.');
	}
	return userId;
}

async function requireMemberOrAdmin() {
	const userId = requireUserId();
	const client = await whop();
	const bizAccess = await client.users.checkAccess(COMPANY_ID, { id: userId });
	if (bizAccess.access_level === 'admin') return userId;
	const prodAccess = await client.users.checkAccess(PRODUCT_ID, {
		id: userId,
	});
	if (!prodAccess.has_access) {
		throw new Error('Você precisa de uma assinatura ativa para usar o copiloto.');
	}
	return userId;
}

// ---------- Knowledge base management (admin only) ----------

export const listSources = createServerFn({ method: 'GET' }).handler(async () => {
	await requireMemberOrAdmin();
	return db()
		.select()
		.from(knowledgeSources)
		.where(eq(knowledgeSources.companyId, COMPANY_ID))
		.orderBy(desc(knowledgeSources.createdAt))
		.all();
});

async function insertSource(params: { title: string; sourceType: string; content: string; userId: string }) {
	const [source] = await db()
		.insert(knowledgeSources)
		.values({
			companyId: COMPANY_ID,
			title: params.title,
			sourceType: params.sourceType,
			content: params.content,
			createdByUserId: params.userId,
		})
		.returning();

	const chunks = chunkText(params.content);
	if (chunks.length > 0) {
		await db()
			.insert(knowledgeChunks)
			.values(
				chunks.map((content, i) => ({
					sourceId: source.id,
					companyId: COMPANY_ID,
					chunkIndex: i,
					content,
				})),
			);
	}
	return source;
}

export const addManualSource = createServerFn({ method: 'POST' })
	.inputValidator((input: { title: string; content: string }) => input)
	.handler(async ({ data }) => {
		const userId = await requireAdmin();
		if (!data.title.trim() || !data.content.trim()) {
			throw new Error('Título e conteúdo são obrigatórios.');
		}
		return insertSource({
			title: data.title,
			sourceType: 'manual',
			content: data.content,
			userId,
		});
	});

export const deleteSource = createServerFn({ method: 'POST' })
	.inputValidator((input: { id: number }) => input)
	.handler(async ({ data }) => {
		await requireAdmin();
		await db().delete(knowledgeChunks).where(eq(knowledgeChunks.sourceId, data.id));
		await db().delete(knowledgeSources).where(eq(knowledgeSources.id, data.id));
	});

/** Pulls recent forum posts + chat messages from the community into the knowledge base. */
export const syncFromCommunity = createServerFn({ method: 'POST' }).handler(async () => {
	const userId = await requireAdmin();
	const client = await whop();
	let importedCount = 0;

	// Forum posts
	const forumPage = await client.forumPosts.list({
		experience_id: FORUM_EXPERIENCE_ID,
		first: 50,
	});
	for (const post of forumPage.data) {
		if (!post.content || post.content.trim().length < 20) continue;
		const title = post.title ? post.title : `Post no fórum de ${post.user.name ?? post.user.username}`;
		await insertSource({
			title,
			sourceType: 'forum',
			content: post.content,
			userId,
		});
		importedCount++;
	}

	// Chat messages (group consecutive messages into one doc for context)
	const chatPage = await client.messages.list({
		channel_id: CHAT_EXPERIENCE_ID,
		first: 50,
		direction: 'desc',
	});
	const chatLines = chatPage.data
		.filter((m) => m.content && m.content.trim().length > 0)
		.reverse()
		.map((m) => `${m.user.name ?? m.user.username}: ${m.content}`);
	if (chatLines.length > 0) {
		await insertSource({
			title: `Histórico do chat (${new Date().toLocaleDateString('pt-BR')})`,
			sourceType: 'chat',
			content: chatLines.join('\n'),
			userId,
		});
		importedCount++;
	}

	return { importedCount };
});

// ---------- Settings (admin only) ----------

export const getSettings = createServerFn({ method: 'GET' }).handler(async () => {
	await requireAdmin();
	const row = await db().select().from(appSettings).where(eq(appSettings.companyId, COMPANY_ID)).get();
	return { hasOpenaiKey: !!row?.openaiApiKey };
});

export const saveOpenaiKey = createServerFn({ method: 'POST' })
	.inputValidator((input: { apiKey: string }) => input)
	.handler(async ({ data }) => {
		await requireAdmin();
		const existing = await db().select().from(appSettings).where(eq(appSettings.companyId, COMPANY_ID)).get();
		if (existing) {
			await db()
				.update(appSettings)
				.set({ openaiApiKey: data.apiKey, updatedAt: new Date() })
				.where(eq(appSettings.companyId, COMPANY_ID));
		} else {
			await db().insert(appSettings).values({ companyId: COMPANY_ID, openaiApiKey: data.apiKey });
		}
		return { ok: true };
	});

// ---------- Conversations & chat ----------

export const listConversations = createServerFn({ method: 'GET' }).handler(async () => {
	const userId = await requireMemberOrAdmin();
	return db()
		.select()
		.from(conversations)
		.where(and(eq(conversations.companyId, COMPANY_ID), eq(conversations.userId, userId)))
		.orderBy(desc(conversations.createdAt))
		.all();
});

export const listMessagesForConversation = createServerFn({ method: 'GET' })
	.inputValidator((input: { conversationId: number }) => input)
	.handler(async ({ data }) => {
		await requireMemberOrAdmin();
		return db()
			.select()
			.from(messages)
			.where(eq(messages.conversationId, data.conversationId))
			.orderBy(messages.createdAt)
			.all();
	});

export const askQuestion = createServerFn({ method: 'POST' })
	.inputValidator((input: { question: string; conversationId: number | null }) => input)
	.handler(async ({ data }) => {
		const userId = await requireMemberOrAdmin();
		if (!data.question.trim()) throw new Error('Pergunta vazia.');

		let conversationId = data.conversationId;
		if (!conversationId) {
			const [conv] = await db()
				.insert(conversations)
				.values({
					companyId: COMPANY_ID,
					userId,
					title: data.question.slice(0, 60),
				})
				.returning();
			conversationId = conv.id;
		}

		await db().insert(messages).values({
			conversationId,
			role: 'user',
			content: data.question,
		});

		const allChunks = await db().select().from(knowledgeChunks).where(eq(knowledgeChunks.companyId, COMPANY_ID)).all();

		const ranked = scoreChunks(data.question, allChunks).slice(0, 8);

		const settings = await db().select().from(appSettings).where(eq(appSettings.companyId, COMPANY_ID)).get();

		const result = await generateAnswer(data.question, ranked, settings?.openaiApiKey ?? null);

		// enrich citations with source titles
		const sourceIds = [...new Set(result.citations.map((c) => c.sourceId))];
		const sources = sourceIds.length
			? await db().select().from(knowledgeSources).where(inArray(knowledgeSources.id, sourceIds)).all()
			: [];
		const citationsWithTitles = result.citations.map((c) => ({
			...c,
			title: sources.find((s) => s.id === c.sourceId)?.title ?? 'Fonte desconhecida',
		}));

		await db()
			.insert(messages)
			.values({
				conversationId,
				role: 'assistant',
				content: result.answer,
				citationsJson: JSON.stringify(citationsWithTitles),
			});

		return {
			conversationId,
			answer: result.answer,
			citations: citationsWithTitles,
			mode: result.mode,
		};
	});

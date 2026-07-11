/**
 * Lightweight keyword-based retrieval (BM25-lite) over knowledge chunks.
 * Works without any external embeddings API — fully functional out of the box.
 * If an OpenAI key is configured, generation.ts uses these chunks as context
 * for a generative answer with citations.
 */

export type ScoredChunk = {
	id: number;
	sourceId: number;
	content: string;
	score: number;
};

function tokenize(input: string): string[] {
	return input
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '') // strip accents (pt-BR friendly)
		.replace(/[^a-z0-9\s]/g, ' ')
		.split(/\s+/)
		.filter((t) => t.length > 2);
}

const STOPWORDS = new Set([
	'que',
	'para',
	'com',
	'uma',
	'dos',
	'das',
	'por',
	'como',
	'mais',
	'the',
	'and',
	'for',
	'you',
	'your',
	'are',
	'was',
	'this',
	'that',
	'com o',
]);

export function scoreChunks(query: string, chunks: { id: number; sourceId: number; content: string }[]): ScoredChunk[] {
	const queryTerms = tokenize(query).filter((t) => !STOPWORDS.has(t));
	if (queryTerms.length === 0) return [];

	const docs = chunks.map((c) => ({ ...c, terms: tokenize(c.content) }));
	const avgLen = docs.reduce((sum, d) => sum + d.terms.length, 0) / (docs.length || 1);
	const N = docs.length;

	// document frequency per query term
	const df = new Map<string, number>();
	for (const term of new Set(queryTerms)) {
		let count = 0;
		for (const d of docs) {
			if (d.terms.includes(term)) count++;
		}
		df.set(term, count);
	}

	const k1 = 1.5;
	const b = 0.75;

	const scored: ScoredChunk[] = docs.map((d) => {
		let score = 0;
		const termFreq = new Map<string, number>();
		for (const t of d.terms) {
			termFreq.set(t, (termFreq.get(t) ?? 0) + 1);
		}
		for (const term of queryTerms) {
			const tf = termFreq.get(term) ?? 0;
			if (tf === 0) continue;
			const docFreq = df.get(term) ?? 0;
			const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
			const denom = tf + k1 * (1 - b + (b * d.terms.length) / (avgLen || 1));
			score += idf * ((tf * (k1 + 1)) / (denom || 1));
		}
		return { id: d.id, sourceId: d.sourceId, content: d.content, score };
	});

	return scored.filter((s) => s.score > 0).sort((a, b2) => b2.score - a.score);
}

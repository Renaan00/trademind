/**
 * Answer generation: uses OpenAI chat completions if the company has configured
 * an API key in settings. Otherwise falls back to an extractive answer built
 * directly from the top retrieved chunks — the copilot always works, even
 * with zero external dependencies.
 */

import type { ScoredChunk } from '@/lib/retrieval';

export type CitedAnswer = {
	answer: string;
	citations: { sourceId: number; snippet: string }[];
	mode: 'generative' | 'extractive';
};

export async function generateAnswer(
	question: string,
	topChunks: ScoredChunk[],
	openaiApiKey: string | null,
): Promise<CitedAnswer> {
	const citations = topChunks.slice(0, 5).map((c) => ({ sourceId: c.sourceId, snippet: c.content.slice(0, 240) }));

	if (!openaiApiKey) {
		if (topChunks.length === 0) {
			return {
				answer:
					'Ainda não encontrei nada na base de conhecimento sobre isso. Peça a um admin para adicionar mais conteúdo (chat, fórum ou aulas) na aba Base de Conhecimento.',
				citations: [],
				mode: 'extractive',
			};
		}
		const bullets = citations.map((c) => `• ${c.snippet}${c.snippet.length >= 240 ? '...' : ''}`).join('\n\n');
		return {
			answer: `Aqui está o que encontrei na base de conhecimento sobre "${question}":\n\n${bullets}\n\n(Modo extrativo — configure uma chave OpenAI em Configurações para respostas geradas por IA com melhor síntese.)`,
			citations,
			mode: 'extractive',
		};
	}

	const context = topChunks
		.slice(0, 6)
		.map((c, i) => `[Fonte ${i + 1}] ${c.content}`)
		.join('\n\n---\n\n');

	const systemPrompt =
		'Você é o copiloto de IA de uma comunidade de trading. Responda à pergunta do usuário usando APENAS as informações fornecidas no contexto abaixo. Sempre cite as fontes usando [Fonte N]. Se o contexto não tiver a resposta, diga isso claramente em vez de inventar. Responda no mesmo idioma da pergunta.';

	const res = await fetch('https://api.openai.com/v1/chat/completions', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${openaiApiKey}`,
		},
		body: JSON.stringify({
			model: 'gpt-4o-mini',
			messages: [
				{ role: 'system', content: systemPrompt },
				{
					role: 'user',
					content: `Contexto:\n\n${context}\n\nPergunta: ${question}`,
				},
			],
			temperature: 0.3,
		}),
	});

	if (!res.ok) {
		const errText = await res.text().catch(() => '');
		throw new Error(`OpenAI request failed: ${res.status} ${errText}`);
	}

	const json = (await res.json()) as {
		choices: { message: { content: string } }[];
	};
	const answer = json.choices[0]?.message.content ?? 'Não consegui gerar uma resposta.';

	return { answer, citations, mode: 'generative' };
}

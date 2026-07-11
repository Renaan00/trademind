/**
 * Text chunking utilities for the knowledge base.
 * Splits raw text into overlapping chunks suitable for retrieval.
 */

const CHUNK_SIZE = 900; // characters
const CHUNK_OVERLAP = 150;

export function chunkText(text: string): string[] {
	const clean = text.replace(/\r\n/g, '\n').trim();
	if (clean.length <= CHUNK_SIZE) return [clean];

	const chunks: string[] = [];
	let start = 0;
	while (start < clean.length) {
		const end = Math.min(start + CHUNK_SIZE, clean.length);
		// try to break on a paragraph/sentence boundary near the end
		let breakPoint = end;
		if (end < clean.length) {
			const lastNewline = clean.lastIndexOf('\n', end);
			const lastPeriod = clean.lastIndexOf('. ', end);
			const candidate = Math.max(lastNewline, lastPeriod);
			if (candidate > start + CHUNK_SIZE * 0.5) {
				breakPoint = candidate + 1;
			}
		}
		chunks.push(clean.slice(start, breakPoint).trim());
		if (breakPoint >= clean.length) break;
		start = breakPoint - CHUNK_OVERLAP;
		if (start < 0) start = 0;
	}
	return chunks.filter((c) => c.length > 0);
}

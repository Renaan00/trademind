import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useRef, useEffect } from 'react';
import { askQuestion, listConversations, listMessagesForConversation } from '@/lib/server';
import { Send, Loader2, BookOpen, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

type Citation = { sourceId: number; title: string; snippet: string };

export function ChatPanel() {
	const queryClient = useQueryClient();
	const [conversationId, setConversationId] = useState<number | null>(null);
	const [input, setInput] = useState('');
	const bottomRef = useRef<HTMLDivElement>(null);

	const { data: conversations } = useQuery({
		queryKey: ['conversations'],
		queryFn: () => listConversations(),
	});

	const { data: history } = useQuery({
		queryKey: ['messages', conversationId],
		queryFn: () => (conversationId ? listMessagesForConversation({ data: { conversationId } }) : Promise.resolve([])),
		enabled: !!conversationId,
	});

	const ask = useMutation({
		mutationFn: (question: string) => askQuestion({ data: { question, conversationId } }),
		onSuccess: (res) => {
			setConversationId(res.conversationId);
			queryClient.invalidateQueries({ queryKey: ['conversations'] });
			queryClient.invalidateQueries({
				queryKey: ['messages', res.conversationId],
			});
		},
	});

	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [history, ask.isPending]);

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const q = input.trim();
		if (!q || ask.isPending) return;
		setInput('');
		ask.mutate(q);
	}

	return (
		<div className="flex h-full">
			{/* Sidebar: conversation history */}
			<aside className="hidden w-56 shrink-0 flex-col border-r border-neutral-800 p-3 md:flex">
				<button
					type="button"
					onClick={() => setConversationId(null)}
					className="mb-3 flex items-center gap-1.5 rounded-md bg-neutral-800 px-2.5 py-1.5 text-sm text-neutral-200 hover:bg-neutral-700"
				>
					<Plus className="h-3.5 w-3.5" /> Nova conversa
				</button>
				<div className="flex flex-1 flex-col gap-1 overflow-y-auto">
					{conversations?.map((c) => (
						<button
							type="button"
							key={c.id}
							onClick={() => setConversationId(c.id)}
							className={cn(
								'truncate rounded-md px-2 py-1.5 text-left text-xs',
								conversationId === c.id
									? 'bg-emerald-500/15 text-emerald-400'
									: 'text-neutral-400 hover:bg-neutral-800',
							)}
						>
							{c.title}
						</button>
					))}
				</div>
			</aside>

			{/* Chat area */}
			<div className="flex flex-1 flex-col">
				<div className="flex-1 overflow-y-auto px-4 py-4">
					{!conversationId && (
						<div className="mx-auto max-w-lg pt-10 text-center text-neutral-500">
							<BookOpen className="mx-auto mb-3 h-8 w-8 text-emerald-400/70" />
							<p className="font-medium text-neutral-300">Pergunte qualquer coisa sobre a comunidade</p>
							<p className="mt-1 text-sm">
								Estratégias, respostas de aulas, discussões antigas do chat e do fórum — tudo com fontes citadas.
							</p>
						</div>
					)}
					<div className="mx-auto flex max-w-2xl flex-col gap-4">
						{history?.map((m) => (
							<MessageBubble
								key={m.id}
								role={m.role as 'user' | 'assistant'}
								content={m.content}
								citations={m.citationsJson ? (JSON.parse(m.citationsJson) as Citation[]) : []}
							/>
						))}
						{ask.isPending && (
							<div className="flex items-center gap-2 text-sm text-neutral-500">
								<Loader2 className="h-4 w-4 animate-spin" />
								Consultando a base de conhecimento...
							</div>
						)}
						{ask.isError && <p className="text-sm text-red-400">Erro: {(ask.error as Error).message}</p>}
						<div ref={bottomRef} />
					</div>
				</div>

				<form onSubmit={handleSubmit} className="border-t border-neutral-800 p-3">
					<div className="mx-auto flex max-w-2xl gap-2">
						<input
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder="Pergunte sobre estratégias, aulas ou discussões da comunidade..."
							className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-emerald-500"
						/>
						<button
							type="submit"
							disabled={ask.isPending || !input.trim()}
							className="flex items-center justify-center rounded-md bg-emerald-500 px-3 py-2 text-neutral-950 disabled:opacity-40"
						>
							<Send className="h-4 w-4" />
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

function MessageBubble({
	role,
	content,
	citations,
}: {
	role: 'user' | 'assistant';
	content: string;
	citations: Citation[];
}) {
	const isUser = role === 'user';
	return (
		<div
			className={cn(
				'max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap',
				isUser ? 'self-end bg-emerald-500 text-neutral-950' : 'self-start bg-neutral-800 text-neutral-100',
			)}
		>
			{content}
			{citations.length > 0 && (
				<div className="mt-2 flex flex-col gap-1 border-t border-neutral-700/50 pt-2">
					<span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Fontes</span>
					{citations.map((c, i) => (
						<div key={i} className="text-xs text-neutral-400">
							📄 {c.title}
						</div>
					))}
				</div>
			)}
		</div>
	);
}

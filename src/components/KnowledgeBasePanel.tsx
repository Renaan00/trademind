import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { addManualSource, deleteSource, listSources, syncFromCommunity } from '@/lib/server';
import { Plus, RefreshCw, Trash2, FileText, MessagesSquare, GraduationCap } from 'lucide-react';

const TYPE_ICON: Record<string, React.ReactNode> = {
	manual: <FileText className="h-3.5 w-3.5" />,
	forum: <MessagesSquare className="h-3.5 w-3.5" />,
	chat: <MessagesSquare className="h-3.5 w-3.5" />,
	lesson: <GraduationCap className="h-3.5 w-3.5" />,
};

export function KnowledgeBasePanel() {
	const queryClient = useQueryClient();
	const [title, setTitle] = useState('');
	const [content, setContent] = useState('');
	const [showForm, setShowForm] = useState(false);

	const { data: sources, isLoading } = useQuery({
		queryKey: ['sources'],
		queryFn: () => listSources(),
	});

	const add = useMutation({
		mutationFn: () => addManualSource({ data: { title, content } }),
		onSuccess: () => {
			setTitle('');
			setContent('');
			setShowForm(false);
			queryClient.invalidateQueries({ queryKey: ['sources'] });
		},
	});

	const remove = useMutation({
		mutationFn: (id: number) => deleteSource({ data: { id } }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sources'] }),
	});

	const sync = useMutation({
		mutationFn: () => syncFromCommunity(),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sources'] }),
	});

	return (
		<div className="h-full overflow-y-auto p-4">
			<div className="mx-auto max-w-2xl">
				<div className="mb-4 flex items-center justify-between">
					<h2 className="text-lg font-semibold">Base de Conhecimento</h2>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() => sync.mutate()}
							disabled={sync.isPending}
							className="flex items-center gap-1.5 rounded-md border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800 disabled:opacity-50"
						>
							<RefreshCw className={`h-3.5 w-3.5 ${sync.isPending ? 'animate-spin' : ''}`} />
							Sincronizar chat/fórum
						</button>
						<button
							type="button"
							onClick={() => setShowForm((s) => !s)}
							className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-sm text-neutral-950"
						>
							<Plus className="h-3.5 w-3.5" /> Adicionar
						</button>
					</div>
				</div>

				{sync.isSuccess && (
					<p className="mb-3 text-sm text-emerald-400">
						{sync.data.importedCount} novo(s) documento(s) importado(s) do chat e fórum.
					</p>
				)}
				{sync.isError && (
					<p className="mb-3 text-sm text-red-400">Erro ao sincronizar: {(sync.error as Error).message}</p>
				)}

				{showForm && (
					<div className="mb-4 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
						<input
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Título (ex: Estratégia de rompimento de faixa)"
							className="mb-2 w-full rounded-md border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-500"
						/>
						<textarea
							value={content}
							onChange={(e) => setContent(e.target.value)}
							placeholder="Cole aqui a transcrição da aula, resumo de estratégia, ou nota manual..."
							rows={6}
							className="mb-2 w-full rounded-md border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-500"
						/>
						<button
							type="button"
							onClick={() => add.mutate()}
							disabled={add.isPending || !title.trim() || !content.trim()}
							className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm text-neutral-950 disabled:opacity-40"
						>
							{add.isPending ? 'Salvando...' : 'Salvar'}
						</button>
						{add.isError && <p className="mt-2 text-sm text-red-400">{(add.error as Error).message}</p>}
					</div>
				)}

				{isLoading && <p className="text-sm text-neutral-500">Carregando...</p>}

				<div className="flex flex-col gap-2">
					{sources?.map((s) => (
						<div
							key={s.id}
							className="flex items-start justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-900 p-3"
						>
							<div className="min-w-0 flex-1">
								<div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-neutral-500">
									{TYPE_ICON[s.sourceType] ?? <FileText className="h-3.5 w-3.5" />}
									{s.sourceType}
								</div>
								<p className="mt-0.5 truncate font-medium text-neutral-200">{s.title}</p>
								<p className="mt-1 line-clamp-2 text-xs text-neutral-500">{s.content}</p>
							</div>
							<button
								type="button"
								onClick={() => remove.mutate(s.id)}
								className="shrink-0 rounded-md p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-400"
							>
								<Trash2 className="h-4 w-4" />
							</button>
						</div>
					))}
					{sources && sources.length === 0 && (
						<p className="text-sm text-neutral-500">
							Nenhum conteúdo ainda. Adicione manualmente ou sincronize o chat/fórum da comunidade.
						</p>
					)}
				</div>
			</div>
		</div>
	);
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { getSettings, saveOpenaiKey } from '@/lib/server';
import { KeyRound, CheckCircle2 } from 'lucide-react';

export function SettingsPanel() {
	const queryClient = useQueryClient();
	const [apiKey, setApiKey] = useState('');

	const { data: settings } = useQuery({
		queryKey: ['settings'],
		queryFn: () => getSettings(),
	});

	const save = useMutation({
		mutationFn: () => saveOpenaiKey({ data: { apiKey } }),
		onSuccess: () => {
			setApiKey('');
			queryClient.invalidateQueries({ queryKey: ['settings'] });
		},
	});

	return (
		<div className="h-full overflow-y-auto p-4">
			<div className="mx-auto max-w-lg">
				<h2 className="mb-1 text-lg font-semibold">Configurações</h2>
				<p className="mb-4 text-sm text-neutral-500">
					Conecte uma chave da OpenAI para respostas geradas por IA com síntese completa. Sem uma chave, o copiloto
					responde no modo extrativo (mostra os trechos mais relevantes da base de conhecimento).
				</p>

				<div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
					<div className="mb-3 flex items-center gap-2 text-sm">
						<KeyRound className="h-4 w-4 text-emerald-400" />
						<span className="font-medium">Chave da API OpenAI</span>
						{settings?.hasOpenaiKey && (
							<span className="ml-auto flex items-center gap-1 text-xs text-emerald-400">
								<CheckCircle2 className="h-3.5 w-3.5" /> Configurada
							</span>
						)}
					</div>
					<input
						type="password"
						value={apiKey}
						onChange={(e) => setApiKey(e.target.value)}
						placeholder="sk-..."
						className="mb-2 w-full rounded-md border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-500"
					/>
					<button
						type="button"
						onClick={() => save.mutate()}
						disabled={save.isPending || !apiKey.trim()}
						className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm text-neutral-950 disabled:opacity-40"
					>
						{save.isPending ? 'Salvando...' : 'Salvar chave'}
					</button>
					{save.isSuccess && <p className="mt-2 text-sm text-emerald-400">Chave salva com sucesso.</p>}
					{save.isError && <p className="mt-2 text-sm text-red-400">{(save.error as Error).message}</p>}
				</div>
			</div>
		</div>
	);
}

import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getMyRole } from '@/lib/server';
import { ChatPanel } from '@/components/ChatPanel';
import { KnowledgeBasePanel } from '@/components/KnowledgeBasePanel';
import { SettingsPanel } from '@/components/SettingsPanel';
import { MessageSquare, Database, Settings, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/')({ component: App });

type Tab = 'chat' | 'knowledge' | 'settings';

function App() {
	const { data: role, isLoading } = useQuery({
		queryKey: ['my-role'],
		queryFn: () => getMyRole(),
	});
	const [tab, setTab] = useState<Tab>('chat');

	if (isLoading) {
		return (
			<div className="flex h-screen items-center justify-center bg-neutral-950 text-neutral-400">Carregando...</div>
		);
	}

	if (role === 'no_access') {
		return (
			<div className="flex h-screen flex-col items-center justify-center gap-2 bg-neutral-950 text-center text-neutral-300">
				<Bot className="mb-2 h-10 w-10 text-emerald-400" />
				<p className="text-lg font-medium">Acesso restrito</p>
				<p className="max-w-sm text-sm text-neutral-500">
					Você precisa de uma assinatura ativa do TradeMind AI Copilot para usar esta ferramenta.
				</p>
			</div>
		);
	}

	const isAdmin = role === 'admin';

	return (
		<div className="flex h-screen flex-col bg-neutral-950 text-neutral-100">
			<header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
				<div className="flex items-center gap-2">
					<Bot className="h-5 w-5 text-emerald-400" />
					<span className="font-semibold">TradeMind AI Copilot</span>
				</div>
				<nav className="flex gap-1">
					<TabButton
						active={tab === 'chat'}
						onClick={() => setTab('chat')}
						icon={<MessageSquare className="h-4 w-4" />}
						label="Perguntar"
					/>
					{isAdmin && (
						<TabButton
							active={tab === 'knowledge'}
							onClick={() => setTab('knowledge')}
							icon={<Database className="h-4 w-4" />}
							label="Base de Conhecimento"
						/>
					)}
					{isAdmin && (
						<TabButton
							active={tab === 'settings'}
							onClick={() => setTab('settings')}
							icon={<Settings className="h-4 w-4" />}
							label="Configurações"
						/>
					)}
				</nav>
			</header>

			<main className="flex-1 overflow-hidden">
				{tab === 'chat' && <ChatPanel />}
				{tab === 'knowledge' && isAdmin && <KnowledgeBasePanel />}
				{tab === 'settings' && isAdmin && <SettingsPanel />}
			</main>
		</div>
	);
}

function TabButton({
	active,
	onClick,
	icon,
	label,
}: {
	active: boolean;
	onClick: () => void;
	icon: React.ReactNode;
	label: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
				active ? 'bg-emerald-500/15 text-emerald-400' : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200',
			)}
		>
			{icon}
			<span className="hidden sm:inline">{label}</span>
		</button>
	);
}

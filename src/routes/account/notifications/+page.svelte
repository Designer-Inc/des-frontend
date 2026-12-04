<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatDate } from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	interface Notification {
		id: string;
		type: string;
		title: string;
		body: string;
		readAt: string | null;
		createdAt: string;
	}

	interface NotificationList {
		items: Notification[];
		page: number;
		limit: number;
		total: number;
		hasMore: boolean;
	}

	let ready = $state(false);
	let loading = $state(true);
	let items = $state<Notification[]>([]);
	let error = $state<string | null>(null);
	let unreadOnly = $state(false);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			const result = await api<NotificationList>(
				`/notifications?limit=50${unreadOnly ? '&unreadOnly=true' : ''}`
			);
			items = result.items;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити сповіщення';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/notifications')}`, {
					replaceState: true
				});
				return;
			}
			ready = true;
			await load();
		})();
	});

	async function markRead(item: Notification): Promise<void> {
		if (item.readAt) return;
		await api(`/notifications/${item.id}`, {
			method: 'PATCH',
			body: JSON.stringify({ read: true })
		});
		item.readAt = new Date().toISOString();
	}

	async function markAll(): Promise<void> {
		await api('/notifications/read-all', { method: 'POST' });
		const now = new Date().toISOString();
		items = items.map((item) => ({ ...item, readAt: item.readAt ?? now }));
	}
</script>

<svelte:head>
	<title>Сповіщення — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Сповіщення</h1>
			<p>Статуси замовлень і оплат.</p>
		</div>
		<button class="btn btn-secondary btn-sm" type="button" onclick={() => void markAll()}>
			Позначити всі прочитаними
		</button>
	</div>

	{#if !ready || loading}
		<p class="muted">Завантаження…</p>
	{:else if error}
		<p class="notice notice-error" role="alert">{error}</p>
	{:else}
		<nav class="chips" style="margin-bottom: 1rem">
			<button class="chip" class:is-active={!unreadOnly} type="button" onclick={() => { unreadOnly = false; void load(); }}>
				Усі
			</button>
			<button class="chip" class:is-active={unreadOnly} type="button" onclick={() => { unreadOnly = true; void load(); }}>
				Непрочитані
			</button>
		</nav>

		{#if items.length === 0}
			<div class="empty-state"><p>Сповіщень поки немає.</p></div>
		{:else}
			<ul class="order-list">
				{#each items as item (item.id)}
					<li class="card" class:card-flat={item.readAt} style="display: grid; gap: 0.35rem">
						<div style="display: flex; gap: 0.75rem; align-items: center; justify-content: space-between">
							<strong>{item.title}</strong>
							{#if !item.readAt}
								<button class="btn btn-ghost btn-sm" type="button" onclick={() => void markRead(item)}>
									Позначити прочитаним
								</button>
							{:else}
								<span class="badge">Прочитано</span>
							{/if}
						</div>
						<p class="muted" style="margin: 0">{item.body}</p>
						<span class="small subtle">{formatDate(item.createdAt)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</main>

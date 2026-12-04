<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import {
		formatDate,
		ORDER_STATUS_LABELS,
		type OrderList,
		type OrderStatus
	} from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	const filters: Array<{ value: string; label: string }> = [
		{ value: '', label: 'Усі' },
		{ value: 'pending_payment', label: 'Очікують оплату' },
		{ value: 'paid', label: 'Оплачені' },
		{ value: 'on_moderation', label: 'На модерації' },
		{ value: 'in_production', label: 'Друкуються' },
		{ value: 'shipped', label: 'Відправлені' },
		{ value: 'delivered', label: 'Доставлені' },
		{ value: 'cancelled', label: 'Скасовані' }
	];

	let ready = $state(false);
	let loading = $state(false);
	let orders = $state<OrderList | null>(null);
	let filter = $state('');
	let page = $state(1);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let requestId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			const query = new URLSearchParams({ page: String(page), limit: '10' });
			if (filter) query.set('status', filter);
			orders = await api<OrderList>(`/orders?${query}`);
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.message;
				errorCode = cause.code;
				requestId = cause.requestId;
			} else {
				error = 'Немає зв’язку з сервером';
			}
			orders = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/orders')}`, { replaceState: true });
				return;
			}
			ready = true;
			await load();
		})();
	});

	async function selectFilter(value: string): Promise<void> {
		filter = value;
		page = 1;
		await load();
	}

	async function goPage(next: number): Promise<void> {
		page = next;
		await load();
	}
</script>

<svelte:head>
	<title>Історія замовлень — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Історія замовлень</h1>
			<p>Відстежуйте статус друку та доставки.</p>
		</div>
		<a class="btn btn-secondary btn-sm" href="/catalog">← До каталогу</a>
	</div>

	{#if !ready}
		<p class="muted">Завантаження…</p>
	{:else}
		<nav class="chips" aria-label="Фільтр замовлень" style="margin-bottom: 1.5rem">
			{#each filters as item (item.value)}
				<button
					type="button"
					class="chip"
					class:is-active={filter === item.value}
					aria-pressed={filter === item.value}
					onclick={() => void selectFilter(item.value)}
				>
					{item.label}
				</button>
			{/each}
		</nav>

		{#if loading}
			<p class="muted">Завантажуємо замовлення…</p>
		{:else if error}
			<p class="notice notice-error" role="alert">
				{error}
				{#if errorCode}<span class="meta">{errorCode}</span>{/if}
				{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
			</p>
		{:else if !orders || orders.items.length === 0}
			<div class="empty-state">
				<h2 style="margin: 0">Замовлень поки немає</h2>
				<p>Оберіть товар у каталозі й оформіть перше замовлення.</p>
				<a class="btn" href="/catalog">До каталогу</a>
			</div>
		{:else}
			<ul class="order-list">
				{#each orders.items as order (order.id)}
					<li class="order-card">
						<div>
							<h2>Замовлення № {order.orderNumber}</h2>
							<p>{formatDate(order.createdAt)} · {order.itemCount} поз.</p>
							<span class={`badge status-${order.status}`}>
								{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
							</span>
						</div>
						<strong>{formatPrice(order.totalMinor, order.currency)}</strong>
						<a class="btn btn-secondary btn-sm" href={`/account/orders/${order.id}`}>Деталі</a>
					</li>
				{/each}
			</ul>

			{#if orders.total > orders.limit}
				<nav class="pagination" aria-label="Сторінки замовлень">
					{#if orders.page > 1}
						<button class="btn btn-secondary btn-sm" type="button" onclick={() => void goPage(orders!.page - 1)}>
							← Попередня
						</button>
					{/if}
					<span class="muted small">Сторінка {orders.page} з {Math.max(1, Math.ceil(orders.total / orders.limit))}</span>
					{#if orders.hasMore}
						<button class="btn btn-secondary btn-sm" type="button" onclick={() => void goPage(orders!.page + 1)}>
							Наступна →
						</button>
					{/if}
				</nav>
			{/if}
		{/if}
	{/if}
</main>

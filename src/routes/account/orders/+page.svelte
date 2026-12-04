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

<main id="main" class="orders">
	<h1>Історія замовлень</h1>
	<p class="muted">Відстежуйте статус друку та доставки.</p>

	{#if !ready}
		<p>Завантаження…</p>
	{:else}
		<nav class="filters" aria-label="Фільтр замовлень">
			{#each filters as item (item.value)}
				<button
					type="button"
					class:selected={filter === item.value}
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
			<p class="error" role="alert">
				{error}
				{#if errorCode}<span class="meta">{errorCode}</span>{/if}
				{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
			</p>
		{:else if !orders || orders.items.length === 0}
			<p class="empty">Замовлень поки немає.</p>
			<a class="button" href="/catalog">До каталогу</a>
		{:else}
			<ul class="list">
				{#each orders.items as order (order.id)}
					<li class="order">
						<div class="main">
							<p class="number">Замовлення № {order.orderNumber}</p>
							<p class="muted">{formatDate(order.createdAt)}</p>
							<span class={`status status-${order.status}`}>
								{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
							</span>
						</div>
						<div class="meta-block">
							<p>{order.itemCount} поз.</p>
							<strong>{formatPrice(order.totalMinor, order.currency)}</strong>
						</div>
						<a class="details" href={`/account/orders/${order.id}`}>Деталі</a>
					</li>
				{/each}
			</ul>

			{#if orders.total > orders.limit}
				<nav class="pagination" aria-label="Сторінки замовлень">
					{#if orders.page > 1}
						<button type="button" onclick={() => void goPage(orders!.page - 1)}>← Попередня</button>
					{/if}
					<span>Сторінка {orders.page} з {Math.max(1, Math.ceil(orders.total / orders.limit))}</span>
					{#if orders.hasMore}
						<button type="button" onclick={() => void goPage(orders!.page + 1)}>Наступна →</button>
					{/if}
				</nav>
			{/if}
		{/if}
	{/if}
</main>

<style>
	.orders {
		max-width: 56rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	h1 {
		font-size: 2rem;
		margin-bottom: 0.25rem;
	}

	.muted {
		color: #555555;
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 1.5rem 0;
	}

	.filters button {
		font: inherit;
		padding: 0.4rem 0.9rem;
		border: 1px solid #111111;
		border-radius: 999px;
		background: transparent;
		cursor: pointer;
	}

	.filters button.selected {
		background: #111111;
		color: #ffffff;
	}

	.list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.75rem;
	}

	.order {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 1rem;
		align-items: center;
		padding: 1rem;
		border: 1px solid #e4e4e4;
		border-radius: 1rem;
	}

	.number {
		font-weight: 600;
		margin: 0;
	}

	.main p {
		margin: 0.15rem 0;
	}

	.status {
		display: inline-block;
		margin-top: 0.35rem;
		padding: 0.15rem 0.6rem;
		border-radius: 999px;
		font-size: 0.8rem;
		background: #f2f2f2;
	}

	.status-pending_payment {
		background: #fef3c7;
	}

	.status-cancelled,
	.status-refunded {
		background: #fee2e2;
	}

	.status-delivered {
		background: #dcfce7;
	}

	.meta-block {
		text-align: right;
	}

	.meta-block p {
		margin: 0;
		color: #555555;
	}

	.details {
		padding: 0.4rem 0.9rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
		color: inherit;
		text-decoration: none;
	}

	.pagination {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: center;
		margin-top: 1.5rem;
	}

	.pagination button {
		font: inherit;
		border: 0;
		background: transparent;
		text-decoration: underline;
		cursor: pointer;
	}

	.button {
		display: inline-block;
		padding: 0.75rem 1.25rem;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		text-decoration: none;
	}

	.error {
		color: #b91c1c;
	}

	.meta {
		display: block;
		font-size: 0.75rem;
		color: #555555;
	}

	.empty {
		color: #555555;
	}

	@media (max-width: 40rem) {
		.order {
			grid-template-columns: 1fr;
		}

		.meta-block {
			text-align: left;
		}
	}
</style>

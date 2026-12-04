<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import {
		formatDate,
		ORDER_STATUS_LABELS,
		PAYMENT_STATUS_LABELS,
		type AdminOrderList,
		type OrderStatus
	} from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	const STATUSES: OrderStatus[] = [
		'pending_payment',
		'paid',
		'on_moderation',
		'in_production',
		'ready_to_ship',
		'shipped',
		'delivered',
		'cancelled',
		'refunded'
	];

	let ready = $state(false);
	let loading = $state(true);
	let orders = $state<AdminOrderList | null>(null);
	let error = $state<string | null>(null);
	let q = $state('');
	let status = $state('');
	let page = $state(1);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			const query = new URLSearchParams({ page: String(page), limit: '20' });
			if (q.trim()) query.set('q', q.trim());
			if (status) query.set('status', status);
			orders = await api<AdminOrderList>(`/admin/orders?${query}`);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити замовлення';
			orders = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/admin/orders')}`, { replaceState: true });
				return;
			}
			if (session.user.role !== 'admin' && session.user.role !== 'super_admin') {
				error = 'Немає доступу до адмінки';
				loading = false;
				ready = true;
				return;
			}
			ready = true;
			await load();
		})();
	});

	function submitFilters(event: SubmitEvent): void {
		event.preventDefault();
		page = 1;
		void load();
	}

	async function goPage(next: number): Promise<void> {
		page = next;
		await load();
	}
</script>

<svelte:head>
	<title>Адмінка: замовлення — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="admin-shell">
		<nav class="admin-nav" aria-label="Адмінка">
			<a href="/admin/orders" aria-current="page">Замовлення</a>
			<a href="/catalog">Каталог</a>
			<a href="/account">Профіль</a>
		</nav>

		<section>
			<div class="page-head">
				<div>
					<h1>Замовлення</h1>
					<p>Черга, статуси й оплати.</p>
				</div>
			</div>

			{#if !ready}
				<p class="muted">Завантаження…</p>
			{:else if error && !orders}
				<p class="notice notice-error" role="alert">{error}</p>
			{:else}
				<form class="filters-row" onsubmit={submitFilters}>
					<label class="field">
						Пошук
						<input bind:value={q} name="q" type="search" placeholder="Номер, ім’я або email" />
					</label>
					<label class="field">
						Статус
						<select bind:value={status} name="status">
							<option value="">Усі</option>
							{#each STATUSES as item (item)}
								<option value={item}>{ORDER_STATUS_LABELS[item]}</option>
							{/each}
						</select>
					</label>
					<button class="btn" type="submit">Застосувати</button>
				</form>

				{#if loading}
					<p class="muted">Завантажуємо…</p>
				{:else if !orders || orders.items.length === 0}
					<div class="empty-state"><p>Замовлень не знайдено.</p></div>
				{:else}
					<div class="table-wrap">
						<table>
							<thead>
								<tr>
									<th>Номер</th>
									<th>Дата</th>
									<th>Статус</th>
									<th>Оплата</th>
									<th>Сума</th>
									<th></th>
								</tr>
							</thead>
							<tbody>
								{#each orders.items as order (order.id)}
									<tr>
										<td>{order.orderNumber}</td>
										<td>{formatDate(order.createdAt)}</td>
										<td>
											<span class={`badge status-${order.status}`}>
												{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
											</span>
										</td>
										<td>{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}</td>
										<td>{formatPrice(order.totalMinor, order.currency)}</td>
										<td>
											<a class="btn btn-secondary btn-sm" href={`/admin/orders/${order.id}`}>Відкрити</a>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					{#if orders.total > orders.limit}
						<nav class="pagination" aria-label="Сторінки">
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
		</section>
	</div>
</main>

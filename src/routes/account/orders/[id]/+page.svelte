<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import {
		formatDate,
		ORDER_STATUS_LABELS,
		type Order,
		type OrderStatus,
		type Payment
	} from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	const PAYMENT_LABELS: Record<string, string> = {
		pending: 'Очікує оплату',
		success: 'Оплачено',
		failed: 'Відхилено',
		refunded: 'Повернено'
	};

	let ready = $state(false);
	let order = $state<Order | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let cancelReason = $state('');
	let cancelling = $state(false);
	let cancelError = $state<string | null>(null);
	let retrying = $state(false);
	let retryError = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			order = await api<Order>(`/orders/${page.params.id}`);
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.status === 404 ? 'Замовлення не знайдено' : cause.message;
				errorCode = cause.code;
				requestId = cause.requestId;
			} else {
				error = 'Немає зв’язку з сервером';
			}
			order = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent(`/account/orders/${page.params.id}`)}`, {
					replaceState: true
				});
				return;
			}
			ready = true;
			await load();
		})();
	});

	async function retryPayment(): Promise<void> {
		if (!order) return;
		retrying = true;
		retryError = null;
		try {
			const payment = await api<Payment>(`/orders/${order.id}/payment`, {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({})
			});
			if (payment.paymentUrl) {
				window.location.assign(payment.paymentUrl);
				return;
			}
			retryError = 'Платіжне посилання не створено';
		} catch (cause) {
			retryError = cause instanceof ApiError ? cause.message : 'Не вдалося повторити оплату';
		} finally {
			retrying = false;
		}
	}

	async function cancel(): Promise<void> {
		if (!order || cancelReason.trim().length < 3) {
			cancelError = 'Вкажіть причину (мінімум 3 символи)';
			return;
		}
		cancelling = true;
		cancelError = null;
		try {
			order = await api<Order>(`/orders/${order.id}/cancel`, {
				method: 'POST',
				body: JSON.stringify({ reason: cancelReason.trim() })
			});
			cancelReason = '';
		} catch (cause) {
			cancelError = cause instanceof ApiError ? cause.message : 'Не вдалося скасувати замовлення';
		} finally {
			cancelling = false;
		}
	}
</script>

<svelte:head>
	<title>{order ? `Замовлення № ${order.orderNumber}` : 'Замовлення'} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="order">
	<a class="back" href="/account/orders">← Історія замовлень</a>

	{#if !ready || loading}
		<p>Завантаження…</p>
	{:else if error}
		<h1>{error}</h1>
		{#if errorCode}<p class="meta">{errorCode}</p>{/if}
		{#if requestId}<p class="meta">Запит: {requestId}</p>{/if}
	{:else if order}
		<header>
			<h1>Замовлення № {order.orderNumber}</h1>
			<p class="muted">
				{formatDate(order.createdAt)} ·
				<span class={`status status-${order.status}`}>
					{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
				</span>
			</p>
		</header>

		<div class="layout">
			<section aria-labelledby="items-title">
				<h2 id="items-title">Позиції</h2>
				<ul class="items">
					{#each order.items as item (item.id)}
						<li>
							<div>
								<p class="name">{item.productName}</p>
								<p class="muted">{item.variantName} · {item.quantity} шт.</p>
								{#if item.discountPercent > 0}
									<p class="discount">Знижка {item.discountPercent}%</p>
								{/if}
							</div>
							<strong>{formatPrice(item.lineTotalMinor, order.currency)}</strong>
						</li>
					{/each}
				</ul>

				<h2>Доставка</h2>
				<p>
					{order.delivery.cityName}, {order.delivery.warehouseName}<br />
					{order.delivery.recipientName} · {order.delivery.recipientPhone}
				</p>

				<h2>Історія статусів</h2>
				<ol class="timeline">
					{#each order.timeline as event, index (index)}
						<li>
							<span class="dot" aria-hidden="true"></span>
							<div>
								<p>{ORDER_STATUS_LABELS[event.toStatus as OrderStatus] ?? event.toStatus}</p>
								<p class="muted">{formatDate(event.at)}{event.note ? ` · ${event.note}` : ''}</p>
							</div>
						</li>
					{/each}
				</ol>
			</section>

			<aside>
				<h2>Оплата</h2>
				<p>{PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}</p>
				{#if order.payment?.failureReason}
					<p class="error">{order.payment.failureReason}</p>
				{/if}
				{#if order.status === 'pending_payment' && order.paymentMethod === 'card'}
					<button class="pay" type="button" onclick={() => void retryPayment()} disabled={retrying}>
						{retrying ? 'Створюємо платіж…' : 'Повторити оплату'}
					</button>
					{#if retryError}<p class="error" role="alert">{retryError}</p>{/if}
				{/if}

				<h2>Сума</h2>
				<dl class="totals">
					<dt>Товари ({order.itemCount})</dt>
					<dd>{formatPrice(order.items.reduce((sum, item) => sum + item.lineSubtotalMinor, 0), order.currency)}</dd>
					<dt>Знижка</dt>
					<dd>{formatPrice(order.items.reduce((sum, item) => sum + item.lineDiscountMinor, 0), order.currency)}</dd>
					<dt>Разом</dt>
					<dd><strong>{formatPrice(order.totalMinor, order.currency)}</strong></dd>
				</dl>

				{#if order.status === 'pending_payment'}
					<div class="cancel">
						<h2>Скасувати замовлення</h2>
						<label>
							Причина
							<textarea rows="3" bind:value={cancelReason}></textarea>
						</label>
						{#if cancelError}<p class="error" role="alert">{cancelError}</p>{/if}
						<button type="button" onclick={() => void cancel()} disabled={cancelling}>
							{cancelling ? 'Скасовуємо…' : 'Скасувати'}
						</button>
					</div>
				{/if}
			</aside>
		</div>
	{/if}
</main>

<style>
	.order {
		max-width: 64rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	.back {
		color: inherit;
	}

	h1 {
		font-size: 2rem;
		margin: 1rem 0 0.25rem;
	}

	h2 {
		font-size: 1.125rem;
		margin-top: 1.5rem;
	}

	.muted {
		color: #555555;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(16rem, 1fr);
		gap: 2rem;
		align-items: start;
	}

	.items {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.75rem;
	}

	.items li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid #e4e4e4;
	}

	.name {
		font-weight: 600;
		margin: 0;
	}

	.items p {
		margin: 0.15rem 0;
	}

	.discount {
		color: #166534;
	}

	.status {
		display: inline-block;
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

	.timeline {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.75rem;
	}

	.timeline li {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}

	.timeline p {
		margin: 0;
	}

	.dot {
		width: 0.6rem;
		height: 0.6rem;
		margin-top: 0.35rem;
		border-radius: 50%;
		background: #111111;
	}

	.totals {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.4rem;
	}

	.totals dt {
		color: #555555;
	}

	.totals dd {
		margin: 0;
		text-align: right;
	}

	.pay {
		padding: 0.5rem 1rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		font: inherit;
		cursor: pointer;
	}

	.cancel {
		border-top: 1px solid #e4e4e4;
		margin-top: 1.5rem;
	}

	.cancel label {
		display: grid;
		gap: 0.25rem;
	}

	textarea {
		font: inherit;
		padding: 0.5rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
	}

	.cancel button {
		margin-top: 0.5rem;
		padding: 0.5rem 1rem;
		border: 1px solid #b91c1c;
		border-radius: 0.5rem;
		background: transparent;
		color: #b91c1c;
		font: inherit;
		cursor: pointer;
	}

	.error {
		color: #b91c1c;
	}

	.meta {
		font-size: 0.75rem;
		color: #555555;
	}

	@media (max-width: 48rem) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>

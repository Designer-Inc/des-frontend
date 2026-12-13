<script lang="ts">
	import { localizeVariantName, productName } from '#lib/i18n-catalog';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, apiBlob, ApiError } from '#lib/api';
	import { INVOICE_STATUS_LABELS, invoicePdfPath, openPdfBlob } from '#lib/invoice';
	import { formatPrice } from '#lib/catalog';
	import {
		formatDate,
		ORDER_STATUS_LABELS,
		SHIPMENT_STATUS_LABELS,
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
	let pdfBusy = $state(false);
	let pdfError = $state<string | null>(null);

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

	async function openInvoicePdf(): Promise<void> {
		if (!order?.invoice) return;
		pdfBusy = true;
		pdfError = null;
		try {
			const blob = await apiBlob(invoicePdfPath(order.invoice));
			if (!openPdfBlob(blob)) pdfError = 'Браузер заблокував нову вкладку: дозвольте спливні вікна для сайту';
		} catch (cause) {
			pdfError = cause instanceof ApiError ? cause.message : 'Не вдалося відкрити PDF';
		} finally {
			pdfBusy = false;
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

<main id="main" class="page">
	<a class="btn btn-ghost btn-sm" href="/account/orders">← Історія замовлень</a>

	{#if !ready || loading}
		<p class="muted" style="margin-top: 1rem">Завантаження…</p>
	{:else if error}
		<div class="empty-state" style="margin-top: 1rem">
			<h1 style="margin: 0; font-size: 2rem">{error}</h1>
			{#if errorCode}<span class="meta">{errorCode}</span>{/if}
			{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
			<a class="btn" href="/account/orders">До історії</a>
		</div>
	{:else if order}
		<div class="page-head" style="margin-top: 1rem">
			<div>
				<h1 style="margin-bottom: 0.35rem">Замовлення № {order.orderNumber}</h1>
				<p>{formatDate(order.createdAt)}</p>
			</div>
			<span class={`badge status-${order.status}`}>
				{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
			</span>
		</div>

		<div class="two-column">
			<div style="display: grid; gap: 1rem">
				<section class="card" aria-labelledby="items-title">
					<h2 id="items-title" style="margin-top: 0">Позиції</h2>
					<ul class="order-list">
						{#each order.items as item (item.id)}
							<li class="line-item">
								<div>
									<strong>{productName({ name: item.productName })}</strong>
									<p class="small muted" style="margin: 0.15rem 0">
										{localizeVariantName(item.variantName)} · {item.quantity} шт.
									</p>
									{#if item.discountPercent > 0}
										<span class="badge badge-success">Знижка {item.discountPercent}%</span>
									{/if}
								</div>
								<strong>{formatPrice(item.lineTotalMinor, order.currency)}</strong>
							</li>
						{/each}
					</ul>
				</section>

				<section class="card">
					<h2 style="margin-top: 0">Доставка</h2>
					<p style="margin: 0">
						{order.delivery.cityName}, {order.delivery.warehouseName}<br />
						{order.delivery.recipientName} · {order.delivery.recipientPhone}
					</p>
					{#if order.shipment}
						<p style="margin: 0.75rem 0 0">
							ЕН Нової Пошти: <strong>{order.shipment.trackingNumber}</strong>
							<span class="badge">{SHIPMENT_STATUS_LABELS[order.shipment.status] ?? order.shipment.status}</span>
						</p>
						{#if order.shipment.shippedAt}
							<p class="small muted" style="margin: 0.25rem 0 0">
								Відправлено {formatDate(order.shipment.shippedAt)}
							</p>
						{/if}
					{:else if order.status === 'ready_to_ship'}
						<p class="small muted" style="margin: 0.75rem 0 0">
							Замовлення готове, номер ЕН з'явиться після передачі на Нову Пошту.
						</p>
					{/if}
				</section>

				<section class="card">
					<h2 style="margin-top: 0">Історія статусів</h2>
					<ol class="timeline">
						{#each order.timeline as event, index (index)}
							<li>
								<span class="timeline-dot" aria-hidden="true"></span>
								<div>
									<p>{ORDER_STATUS_LABELS[event.toStatus as OrderStatus] ?? event.toStatus}</p>
									<p class="small muted">{formatDate(event.at)}{event.note ? ` · ${event.note}` : ''}</p>
								</div>
							</li>
						{/each}
					</ol>
				</section>
			</div>

			<aside class="summary-panel">
				<h2 style="margin-top: 0">Оплата</h2>
				<p>{PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}</p>
				{#if order.payment?.failureReason}
					<p class="error small">{order.payment.failureReason}</p>
				{/if}
				{#if order.status === 'pending_payment' && order.paymentMethod === 'card'}
					<button class="btn btn-block" type="button" onclick={() => void retryPayment()} disabled={retrying}>
						{retrying ? 'Створюємо платіж…' : 'Повторити оплату'}
					</button>
					{#if retryError}<p class="error small" role="alert">{retryError}</p>{/if}
				{/if}

				{#if order.invoice}
					<h2>Рахунок-фактура</h2>
					<p style="margin: 0 0 0.25rem">
						№ {order.invoice.number}
						<span class={`badge ${order.invoice.status === 'paid' ? 'badge-success' : ''}`}>
							{INVOICE_STATUS_LABELS[order.invoice.status]}
						</span>
					</p>
					<p class="small muted" style="margin: 0 0 0.75rem">
						{formatPrice(order.invoice.totalMinor, order.invoice.currency)} · сплатити до {formatDate(order.invoice.dueAt)}
					</p>
					<button class="btn btn-secondary btn-block" type="button" onclick={() => void openInvoicePdf()} disabled={pdfBusy}>
						{pdfBusy ? 'Готуємо PDF…' : 'Відкрити PDF'}
					</button>
					{#if pdfError}<p class="error small" role="alert">{pdfError}</p>{/if}
				{/if}

				<h2>Сума</h2>
				<dl class="totals">
					<dt>Товари ({order.itemCount})</dt>
					<dd>{formatPrice(order.items.reduce((sum, item) => sum + item.lineSubtotalMinor, 0), order.currency)}</dd>
					<dt>Знижка</dt>
					<dd>{formatPrice(order.items.reduce((sum, item) => sum + item.lineDiscountMinor, 0), order.currency)}</dd>
				</dl>
				<div class="total-row">
					<span>Разом</span>
					<strong>{formatPrice(order.totalMinor, order.currency)}</strong>
				</div>

				{#if order.status === 'pending_payment'}
					<div style="border-top: 1px solid var(--divider); margin-top: 1.5rem; padding-top: 1rem">
						<h2>Скасувати замовлення</h2>
						<label class="field">
							Причина
							<textarea rows="3" bind:value={cancelReason}></textarea>
						</label>
						{#if cancelError}<p class="error small" role="alert">{cancelError}</p>{/if}
						<button class="btn btn-danger btn-block" type="button" onclick={() => void cancel()} disabled={cancelling}>
							{cancelling ? 'Скасовуємо…' : 'Скасувати'}
						</button>
					</div>
				{/if}
			</aside>
		</div>
	{/if}
</main>

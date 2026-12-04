<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import {
		ADMIN_STATUS_TRANSITIONS,
		formatDate,
		ORDER_STATUS_LABELS,
		PAYMENT_STATUS_LABELS,
		PRINT_STATUS_LABELS,
		SHIPMENT_STATUS_LABELS,
		type AdminOrder,
		type Shipment,
		type OrderStatus
	} from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	let ready = $state(false);
	let loading = $state(true);
	let order = $state<AdminOrder | null>(null);
	let error = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let working = $state(false);
	let note = $state('Оновлено адміністратором');
	let nextStatus = $state('');
	let refundReason = $state('');

	const allowed = $derived(order ? ADMIN_STATUS_TRANSITIONS[order.status] : []);
	// Shipping goes through the waybill and a refund through its own endpoint,
	// so the plain status form offers only the other transitions.
	const statusOptions = $derived(
		allowed.filter((item) => item !== 'refunded' && !(item === 'shipped' && order?.status === 'ready_to_ship'))
	);
	const canShip = $derived(order?.status === 'ready_to_ship' && !order.shipment);
	const canRefund = $derived(allowed.includes('refunded'));

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			order = await api<AdminOrder>(`/admin/orders/${page.params.id}`);
			nextStatus = statusOptions[0] ?? '';
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити замовлення';
			order = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent(`/admin/orders/${page.params.id}`)}`, {
					replaceState: true
				});
				return;
			}
			if (!session.has('admin:orders')) {
				error = 'Немає доступу до адмінки';
				loading = false;
				ready = true;
				return;
			}
			ready = true;
			await load();
		})();
	});

	async function markPaid(): Promise<void> {
		if (!order) return;
		working = true;
		actionError = null;
		try {
			order = await api<AdminOrder>(`/admin/orders/${order.id}/mark-paid`, {
				method: 'POST',
				body: JSON.stringify({ note: note.trim() || 'Підтверджено адміністратором' })
			});
			nextStatus = statusOptions[0] ?? '';
		} catch (cause) {
			actionError = cause instanceof ApiError ? cause.message : 'Не вдалося підтвердити оплату';
		} finally {
			working = false;
		}
	}

	async function updateStatus(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!order || !nextStatus) return;
		working = true;
		actionError = null;
		try {
			order = await api<AdminOrder>(`/admin/orders/${order.id}/status`, {
				method: 'PATCH',
				body: JSON.stringify({
					status: nextStatus,
					note: note.trim() || 'Оновлено адміністратором'
				})
			});
			nextStatus = statusOptions[0] ?? '';
		} catch (cause) {
			actionError = cause instanceof ApiError ? cause.message : 'Не вдалося змінити статус';
		} finally {
			working = false;
		}
	}

	async function createShipment(): Promise<void> {
		if (!order) return;
		working = true;
		actionError = null;
		try {
			await api<Shipment>(`/admin/orders/${order.id}/shipment`, {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({
					recipientName: order.delivery.recipientName,
					recipientPhone: order.delivery.recipientPhone,
					cityId: order.delivery.cityId,
					warehouseId: order.delivery.warehouseId,
					payerType: 'recipient',
					description: `Замовлення ${order.orderNumber}`
				})
			});
			await load();
		} catch (cause) {
			actionError = cause instanceof ApiError ? cause.message : 'Не вдалося створити ЕН';
		} finally {
			working = false;
		}
	}

	async function refund(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!order) return;
		const reason = refundReason.trim();
		if (reason.length < 3) {
			actionError = 'Вкажіть причину повернення (щонайменше 3 символи)';
			return;
		}
		const amount = formatPrice(order.totalMinor, order.currency);
		if (!window.confirm(`Повернути ${amount} за замовлення ${order.orderNumber}? Дію не можна скасувати.`)) {
			return;
		}
		working = true;
		actionError = null;
		try {
			order = await api<AdminOrder>(`/admin/orders/${order.id}/refund`, {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ reason })
			});
			refundReason = '';
			nextStatus = statusOptions[0] ?? '';
		} catch (cause) {
			actionError = cause instanceof ApiError ? cause.message : 'Не вдалося повернути кошти';
		} finally {
			working = false;
		}
	}
</script>

<svelte:head>
	<title>{order ? `Адмінка: ${order.orderNumber}` : 'Адмінка: замовлення'} — Дизайнер</title>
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
			<a class="btn btn-ghost btn-sm" href="/admin/orders">← Усі замовлення</a>

			{#if !ready || loading}
				<p class="muted" style="margin-top: 1rem">Завантаження…</p>
			{:else if error}
				<p class="notice notice-error" role="alert" style="margin-top: 1rem">{error}</p>
			{:else if order}
				<div class="page-head" style="margin-top: 1rem">
					<div>
						<h1 style="margin-bottom: 0.35rem">№ {order.orderNumber}</h1>
						<p>{formatDate(order.createdAt)} · {order.user.fullName}</p>
					</div>
					<span class={`badge status-${order.status}`}>
						{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
					</span>
				</div>

				<div class="two-column">
					<div style="display: grid; gap: 1rem">
						<section class="card">
							<h2 style="margin-top: 0">Позиції</h2>
							<ul class="order-list">
								{#each order.items as item (item.id)}
									<li class="line-item">
										<div>
											<strong>{item.productName}</strong>
											<p class="small muted" style="margin: 0.15rem 0">
												{item.variantName} · {item.quantity} шт.
											</p>
											{#if item.designId}
												<span class="badge">Дизайн {item.designId.slice(0, 8)}…</span>
											{/if}
										</div>
										<strong>{formatPrice(item.lineTotalMinor, order.currency)}</strong>
									</li>
								{/each}
							</ul>
						</section>

						<section class="card">
							<h2 style="margin-top: 0">Покупець і доставка</h2>
							<p style="margin: 0">
								{order.customer.name} · {order.customer.phone}<br />
								{order.customer.email}<br />
								{order.delivery.cityName}, {order.delivery.warehouseName}
							</p>
						</section>

						<section class="card">
							<h2 style="margin-top: 0">Історія</h2>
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
						<h2 style="margin-top: 0">Дії</h2>
						{#if actionError}
							<p class="notice notice-error" role="alert">{actionError}</p>
						{/if}

						<label class="field">
							Нотатка
							<textarea rows="2" bind:value={note} maxlength="500"></textarea>
						</label>

						{#if order.status === 'pending_payment'}
							<button class="btn btn-block" type="button" onclick={() => void markPaid()} disabled={working}>
								{working ? 'Оновлюємо…' : 'Підтвердити оплату'}
							</button>
						{/if}

						{#if canShip}
							<button class="btn btn-block" type="button" onclick={() => void createShipment()} disabled={working} style="margin-top: 1rem">
								{working ? 'Створюємо ЕН…' : 'Створити ЕН і відправити'}
							</button>
						{/if}

						{#if statusOptions.length > 0}
							<form onsubmit={updateStatus} style="display: grid; gap: 0.75rem; margin-top: 1rem">
								<label class="field">
									Новий статус
									<select bind:value={nextStatus}>
										{#each statusOptions as item (item)}
											<option value={item}>{ORDER_STATUS_LABELS[item]}</option>
										{/each}
									</select>
								</label>
								<button class="btn btn-secondary btn-block" type="submit" disabled={working}>
									Змінити статус
								</button>
							</form>
						{/if}

						{#if canRefund}
							<form onsubmit={refund} style="display: grid; gap: 0.75rem; margin-top: 1rem">
								<label class="field">
									Причина повернення
									<input bind:value={refundReason} maxlength="500" placeholder="Наприклад, брак друку" />
								</label>
								<button class="btn btn-ghost btn-block" type="submit" disabled={working}>
									Повернути кошти · {formatPrice(order.totalMinor, order.currency)}
								</button>
							</form>
						{/if}

						<h2>Доставка</h2>
						{#if order.shipment}
							<p style="margin: 0">
								ЕН <strong>{order.shipment.trackingNumber}</strong>
								<span class="badge">{SHIPMENT_STATUS_LABELS[order.shipment.status] ?? order.shipment.status}</span>
							</p>
						{:else}
							<p class="small muted" style="margin: 0">ЕН ще не створено</p>
						{/if}

						<h2>Оплата</h2>
						<p>{PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}</p>
						{#if order.payment}
							<p class="small muted" style="margin: 0">
								{order.payment.provider} · {formatPrice(order.payment.amountMinor, order.payment.currency)}
								{#if order.payment.paidAt}<br />{formatDate(order.payment.paidAt)}{/if}
							</p>
						{/if}

						<h2>Сума</h2>
						<div class="total-row" style="margin-top: 0; border-top: 0; padding-top: 0">
							<span>Разом</span>
							<strong>{formatPrice(order.totalMinor, order.currency)}</strong>
						</div>

						{#if order.printJobs.length > 0}
							<h2>Друк</h2>
							<ul class="small muted" style="margin: 0; padding-left: 1.1rem">
								{#each order.printJobs as job (job.id)}
									<li>{PRINT_STATUS_LABELS[job.status] ?? job.status} · спроб: {job.attempts}</li>
								{/each}
							</ul>
						{/if}
					</aside>
				</div>
			{/if}
		</section>
	</div>
</main>

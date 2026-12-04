<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import { BLOCKING_WARNINGS, cartKey, type CartQuote } from '#lib/cart';
	import { cart } from '#lib/cart.svelte';
	import type { DeliveryCity, DeliveryWarehouse, OrderCreateResponse, Payment } from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	const DISCLAIMER_VERSION = '2026-11-01';

	let ready = $state(false);
	let cities = $state<DeliveryCity[]>([]);
	let warehouses = $state<DeliveryWarehouse[]>([]);
	let quote = $state<CartQuote | null>(null);
	let quoteError = $state<string | null>(null);
	let loadingQuote = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let createdOrderId = $state<string | null>(null);

	let name = $state('');
	let email = $state('');
	let phone = $state('');
	let cityId = $state('');
	let warehouseId = $state('');
	let deliveryType = $state<'branch' | 'parcel_locker'>('branch');
	let disclaimer = $state(false);

	let quoteSignature = '';
	let quoteToken = 0;

	const city = $derived(cities.find((item) => item.id === cityId) ?? null);
	const warehouse = $derived(warehouses.find((item) => item.id === warehouseId) ?? null);
	const visibleWarehouses = $derived(warehouses.filter((item) => item.type === deliveryType));
	const blocking = $derived(
		quote?.warnings.some((warning) => BLOCKING_WARNINGS.includes(warning.code)) ?? false
	);
	const canSubmit = $derived(
		ready &&
			!pending &&
			!blocking &&
			Boolean(session.user) &&
			cart.items.length > 0 &&
			quote !== null &&
			name.trim().length > 0 &&
			email.trim().length > 0 &&
			phone.trim().length > 0 &&
			cityId.length > 0 &&
			warehouseId.length > 0 &&
			disclaimer
	);

	async function loadQuote(): Promise<void> {
		if (cart.items.length === 0) return;
		const token = ++quoteToken;
		loadingQuote = true;
		quoteError = null;
		try {
			const result = await api<CartQuote>('/cart/quote', {
				method: 'POST',
				body: JSON.stringify({
					items: cart.items.map((item) => ({
						productId: item.productId,
						variantId: item.variantId,
						designId: item.designId ?? undefined,
						quantity: item.quantity,
						isSample: item.isSample ?? false
					})),
					...(cityId && warehouseId ? { delivery: { cityId, warehouseId } } : {})
				})
			});
			if (token === quoteToken) quote = result;
		} catch (cause) {
			if (token === quoteToken) {
				quote = null;
				quoteError =
					cause instanceof ApiError ? cause.message : 'Не вдалося порахувати замовлення';
			}
		} finally {
			if (token === quoteToken) loadingQuote = false;
		}
	}

	$effect(() => {
		if (!ready) return;
		const next = `${cart.items.map((item) => `${cartKey(item)}=${item.quantity}`).join('|')}|${cityId}|${warehouseId}`;
		if (next !== quoteSignature) {
			quoteSignature = next;
			void loadQuote();
		}
	});

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/checkout')}`, { replaceState: true });
				return;
			}
			if (cart.items.length === 0) {
				await goto('/cart', { replaceState: true });
				return;
			}

			name = session.user.fullName;
			email = session.user.email;
			phone = session.user.phone ?? '';

			try {
				const result = await api<{ items: DeliveryCity[] }>('/delivery/cities');
				cities = result.items;
			} catch {
				cities = [];
			}
			ready = true;
		})();
	});

	async function selectCity(): Promise<void> {
		warehouseId = '';
		warehouses = [];
		if (!cityId) return;
		try {
			const result = await api<{ items: DeliveryWarehouse[] }>(
				`/delivery/warehouses?cityId=${encodeURIComponent(cityId)}`
			);
			warehouses = result.items;
		} catch {
			warehouses = [];
		}
	}

	function selectDeliveryType(type: 'branch' | 'parcel_locker'): void {
		deliveryType = type;
		if (warehouse && warehouse.type !== type) warehouseId = '';
	}

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!canSubmit || !city || !warehouse || !session.user) return;

		pending = true;
		error = null;
		errorCode = null;
		requestId = null;

		try {
			const created = await api<OrderCreateResponse>('/orders', {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({
					items: cart.items.map((item) => ({
						productId: item.productId,
						variantId: item.variantId,
						designId: item.designId ?? undefined,
						quantity: item.quantity,
						isSample: item.isSample ?? false
					})),
					customer: { name, email, phone },
					delivery: {
						cityId: city.id,
						cityName: city.name,
						warehouseId: warehouse.id,
						warehouseName: warehouse.name,
						recipientName: name,
						recipientPhone: phone
					},
					paymentMethod: 'card',
					disclaimerAccepted: true,
					disclaimerVersion: DISCLAIMER_VERSION
				})
			});

			createdOrderId = created.order.id;
			const payment = await api<Payment>(`/orders/${created.order.id}/payment`, {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({})
			});

			cart.clear();
			if (payment.paymentUrl) {
				window.location.assign(payment.paymentUrl);
				return;
			}
			await goto(`/account/orders/${created.order.id}`);
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.message;
				errorCode = cause.code;
				requestId = cause.requestId;
			} else {
				error = 'Немає зв’язку з сервером';
			}
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Оформлення замовлення — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	{#if !ready}
		<p class="muted">Завантаження…</p>
	{:else}
		<p class="small muted"><a href="/cart">Кошик</a> / Оформлення замовлення</p>
		<h1>Оформлення замовлення</h1>

		<form onsubmit={submit} novalidate>
			<div class="two-column" style="margin-top: 1.5rem">
				<div style="display: grid; gap: 1rem">
					<fieldset class="card" style="border: 1px solid var(--divider)">
						<legend class="badge badge-accent">1. Контактні дані</legend>
						<div class="form-grid" style="margin-top: 1rem">
							<label class="field">
								Ім’я та прізвище
								<input name="name" autocomplete="name" required bind:value={name} />
							</label>
							<label class="field">
								Телефон
								<input name="phone" type="tel" autocomplete="tel" required bind:value={phone} />
							</label>
							<label class="field span-2">
								Email
								<input name="email" type="email" autocomplete="email" required bind:value={email} />
							</label>
						</div>
					</fieldset>

					<fieldset class="card" style="border: 1px solid var(--divider)">
						<legend class="badge badge-accent">2. Доставка Новою Поштою</legend>
						<div class="chips" role="group" aria-label="Спосіб доставки" style="margin: 1rem 0">
							<button
								class:is-active={deliveryType === 'branch'}
								class="chip"
								type="button"
								aria-pressed={deliveryType === 'branch'}
								onclick={() => selectDeliveryType('branch')}
							>
								У відділення
							</button>
							<button
								class:is-active={deliveryType === 'parcel_locker'}
								class="chip"
								type="button"
								aria-pressed={deliveryType === 'parcel_locker'}
								onclick={() => selectDeliveryType('parcel_locker')}
							>
								У поштомат
							</button>
						</div>
						<div class="form-grid">
							<label class="field">
								Місто
								<select bind:value={cityId} onchange={() => void selectCity()} required>
									<option value="">Оберіть місто</option>
									{#each cities as item (item.id)}
										<option value={item.id}>{item.name}</option>
									{/each}
								</select>
							</label>
							<label class="field">
								{deliveryType === 'branch' ? 'Відділення' : 'Поштомат'}
								<select bind:value={warehouseId} required disabled={!cityId}>
									<option value="">Оберіть {deliveryType === 'branch' ? 'відділення' : 'поштомат'}</option>
									{#each visibleWarehouses as item (item.id)}
										<option value={item.id}>{item.name} — {item.address}</option>
									{/each}
								</select>
							</label>
						</div>
					</fieldset>

					<fieldset class="card" style="border: 1px solid var(--divider)">
						<legend class="badge badge-accent">3. Підтвердження макета</legend>
						<label class="checkbox" style="margin-top: 1rem">
							<input type="checkbox" bind:checked={disclaimer} required />
							<span>
								Я перевірив(ла) макет: текст, розташування і кольори. Розумію, що персоналізовані
								товари не підлягають поверненню.
							</span>
						</label>
					</fieldset>

					<fieldset class="card" style="border: 1px solid var(--divider)">
						<legend class="badge badge-accent">4. Оплата</legend>
						<label class="checkbox" style="margin-top: 1rem">
							<input type="radio" checked name="payment" value="card" />
							<span>Онлайн карткою (Visa / Mastercard) через захищену сторінку LiqPay</span>
						</label>
						<p class="small muted" style="margin: 0.75rem 0 0">
							Дані картки вводяться на сторінці провайдера й не проходять через наш сервер.
						</p>
					</fieldset>
				</div>

				<aside class="summary-panel" aria-labelledby="order-summary">
					<h2 id="order-summary" style="margin-top: 0">Ваше замовлення</h2>
					<ul class="order-list" style="margin-bottom: 1rem">
						{#each cart.items as item (cartKey(item))}
							<li class="line-item">
								<div>
									<strong>{item.productName}</strong>
									<p class="small muted" style="margin: 0">{item.variantName} · {item.quantity} шт.</p>
								</div>
								<span>{formatPrice(item.unitPriceMinor * item.quantity, item.currency)}</span>
							</li>
						{/each}
					</ul>

					{#if loadingQuote}
						<p class="muted">Рахуємо доставку…</p>
					{:else if quoteError}
						<p class="notice notice-error" role="alert">{quoteError}</p>
					{:else if quote}
						<dl class="totals">
							<dt>Товари ({cart.count})</dt>
							<dd>{formatPrice(quote.subtotalMinor, quote.currency)}</dd>
							<dt>Знижка</dt>
							<dd>{quote.discountMinor > 0 ? `−${formatPrice(quote.discountMinor, quote.currency)}` : formatPrice(0, quote.currency)}</dd>
							<dt>Доставка</dt>
							<dd>{cityId && warehouseId ? formatPrice(quote.deliveryMinor, quote.currency) : 'оберіть відділення'}</dd>
						</dl>
						<div class="total-row">
							<span>До сплати</span>
							<strong>{formatPrice(quote.totalMinor, quote.currency)}</strong>
						</div>

						{#each quote.warnings as warning (warning.code + String(warning.position ?? ''))}
							<p class:error={BLOCKING_WARNINGS.includes(warning.code)} class="small" style="margin: 0.5rem 0 0">
								{warning.message}
							</p>
						{/each}
					{/if}

					<button class="btn btn-block" type="submit" disabled={!canSubmit} style="margin-top: 1rem">
						{pending ? 'Створюємо замовлення…' : 'Підтвердити й оплатити'}
					</button>

					{#if error}
						<p class="notice notice-error" role="alert" style="margin-top: 1rem">
							{error}
							{#if errorCode}<span class="meta">{errorCode}</span>{/if}
							{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
						</p>
						{#if createdOrderId}
							<p class="small"><a href={`/account/orders/${createdOrderId}`}>Замовлення створено — відкрити</a></p>
						{/if}
					{/if}

					<p class="small subtle" style="margin-top: 1rem">
						Натискаючи кнопку, ви погоджуєтесь з умовами користування та політикою конфіденційності.
					</p>
				</aside>
			</div>
		</form>
	{/if}
</main>

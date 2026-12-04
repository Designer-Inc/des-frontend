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

<main id="main" class="checkout">
	{#if !ready}
		<p>Завантаження…</p>
	{:else}
		<p class="crumbs"><a href="/cart">Кошик</a> / Оформлення замовлення</p>
		<h1>Оформлення замовлення</h1>

		<form onsubmit={submit} novalidate>
			<div class="layout">
				<div class="steps">
					<fieldset>
						<legend><span class="num">1</span> Контактні дані</legend>
						<div class="grid">
							<label>
								Ім’я та прізвище
								<input name="name" autocomplete="name" required bind:value={name} />
							</label>
							<label>
								Телефон
								<input name="phone" type="tel" autocomplete="tel" required bind:value={phone} />
							</label>
							<label class="wide">
								Email
								<input name="email" type="email" autocomplete="email" required bind:value={email} />
							</label>
						</div>
					</fieldset>

					<fieldset>
						<legend><span class="num">2</span> Доставка Новою Поштою</legend>
						<div class="types" role="group" aria-label="Спосіб доставки">
							<button
								type="button"
								class:selected={deliveryType === 'branch'}
								onclick={() => selectDeliveryType('branch')}
							>
								У відділення
							</button>
							<button
								type="button"
								class:selected={deliveryType === 'parcel_locker'}
								onclick={() => selectDeliveryType('parcel_locker')}
							>
								У поштомат
							</button>
						</div>
						<div class="grid">
							<label>
								Місто
								<select bind:value={cityId} onchange={() => void selectCity()} required>
									<option value="">Оберіть місто</option>
									{#each cities as item (item.id)}
										<option value={item.id}>{item.name}</option>
									{/each}
								</select>
							</label>
							<label>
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

					<fieldset>
						<legend><span class="num">3</span> Підтвердження макета</legend>
						<label class="check">
							<input type="checkbox" bind:checked={disclaimer} required />
							<span>
								Я перевірив(ла) макет: текст, розташування і кольори. Розумію, що персоналізовані
								товари не підлягають поверненню.
							</span>
						</label>
					</fieldset>

					<fieldset>
						<legend><span class="num">4</span> Оплата</legend>
						<label class="check">
							<input type="radio" checked name="payment" value="card" />
							<span>Онлайн карткою (Visa / Mastercard) через захищену сторінку LiqPay</span>
						</label>
						<p class="muted">Дані картки вводяться на сторінці провайдера й не проходять через наш сервер.</p>
					</fieldset>
				</div>

				<aside class="summary" aria-labelledby="order-summary">
					<h2 id="order-summary">Ваше замовлення</h2>
					<ul class="items">
						{#each cart.items as item (cartKey(item))}
							<li>
								<span>{item.productName}</span>
								<span class="muted">{item.variantName} · {item.quantity} шт.</span>
								<strong>{formatPrice(item.unitPriceMinor * item.quantity, item.currency)}</strong>
							</li>
						{/each}
					</ul>

					{#if loadingQuote}
						<p class="muted">Рахуємо доставку…</p>
					{:else if quoteError}
						<p class="error" role="alert">{quoteError}</p>
					{:else if quote}
						<dl class="totals">
							<dt>Товари ({cart.count})</dt>
							<dd>{formatPrice(quote.subtotalMinor, quote.currency)}</dd>
							<dt>Знижка</dt>
							<dd>{quote.discountMinor > 0 ? `−${formatPrice(quote.discountMinor, quote.currency)}` : '0 ₴'}</dd>
							<dt>Доставка</dt>
							<dd>{cityId && warehouseId ? formatPrice(quote.deliveryMinor, quote.currency) : 'оберіть відділення'}</dd>
						</dl>
						<p class="total">
							<span>До сплати</span>
							<strong>{formatPrice(quote.totalMinor, quote.currency)}</strong>
						</p>

						{#each quote.warnings as warning (warning.code + String(warning.position ?? ''))}
							<p class:error={BLOCKING_WARNINGS.includes(warning.code)} class="warning">{warning.message}</p>
						{/each}
					{/if}

					<button class="button" type="submit" disabled={!canSubmit}>
						{pending ? 'Створюємо замовлення…' : 'Підтвердити й оплатити'}
					</button>

					{#if error}
						<p class="error" role="alert">
							{error}
							{#if errorCode}<span class="meta">{errorCode}</span>{/if}
							{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
						</p>
						{#if createdOrderId}
							<p><a href={`/account/orders/${createdOrderId}`}>Замовлення створено — відкрити</a></p>
						{/if}
					{/if}

					<p class="muted legal">
						Натискаючи кнопку, ви погоджуєтесь з умовами користування та політикою конфіденційності.
					</p>
				</aside>
			</div>
		</form>
	{/if}
</main>

<style>
	.checkout {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	.crumbs {
		color: #555555;
		font-size: 0.875rem;
	}

	h1 {
		font-size: 2rem;
		margin-top: 0.25rem;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(16rem, 1fr);
		gap: 2rem;
		align-items: start;
		margin-top: 1.5rem;
	}

	.steps {
		display: grid;
		gap: 1rem;
	}

	fieldset {
		border: 1px solid #e4e4e4;
		border-radius: 1rem;
		padding: 1.25rem;
	}

	legend {
		font-size: 1.25rem;
		font-weight: 600;
		padding: 0 0.5rem;
	}

	.num {
		display: inline-grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		margin-right: 0.5rem;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		font-size: 0.875rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		margin-top: 1rem;
	}

	label {
		display: grid;
		gap: 0.25rem;
		font-size: 0.875rem;
	}

	label.wide {
		grid-column: 1 / -1;
	}

	input,
	select {
		font: inherit;
		padding: 0.65rem 0.75rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
		background: #ffffff;
	}

	.types {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	.types button {
		font: inherit;
		padding: 0.5rem 0.9rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
		background: transparent;
		cursor: pointer;
	}

	.types button.selected {
		background: #111111;
		color: #ffffff;
	}

	.check {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}

	.check input {
		margin-top: 0.2rem;
	}

	.muted {
		color: #555555;
	}

	.summary {
		border: 1px solid #e4e4e4;
		border-radius: 1rem;
		padding: 1.25rem;
		position: sticky;
		top: 1rem;
	}

	.summary h2 {
		margin-top: 0;
	}

	.items {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		display: grid;
		gap: 0.75rem;
	}

	.items li {
		display: grid;
		gap: 0.15rem;
	}

	.items strong {
		font-weight: 600;
	}

	.totals {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.5rem;
		border-top: 1px solid #e4e4e4;
		padding-top: 1rem;
	}

	.totals dt {
		color: #555555;
	}

	.totals dd {
		margin: 0;
		text-align: right;
	}

	.total {
		display: flex;
		justify-content: space-between;
		margin: 1rem 0;
		font-size: 1.125rem;
	}

	.button {
		width: 100%;
		padding: 0.75rem 1rem;
		border: 0;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		font: inherit;
		cursor: pointer;
	}

	.button:disabled {
		background: #999999;
		cursor: not-allowed;
	}

	.warning {
		color: #92400e;
		font-size: 0.875rem;
	}

	.error {
		color: #b91c1c;
	}

	.meta {
		display: block;
		font-size: 0.75rem;
		color: #555555;
	}

	.legal {
		font-size: 0.75rem;
	}

	@media (max-width: 48rem) {
		.layout {
			grid-template-columns: 1fr;
		}

		.grid {
			grid-template-columns: 1fr;
		}

		.summary {
			position: static;
		}
	}
</style>

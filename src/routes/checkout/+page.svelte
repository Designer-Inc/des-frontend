<script lang="ts">
	import { localizeVariantName, productName } from '#lib/i18n-catalog';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import { BLOCKING_WARNINGS, cartItemPayload, cartKey, cartSignature, type CartQuote } from '#lib/cart';
	import { cart } from '#lib/cart.svelte';
	import { deliveryEstimateText, resolveDeadline, type HolidayConfig } from '#lib/holiday';
	import {
		DEFAULT_DELIVERY_METHODS,
		type DeliveryCity,
		type DeliveryMethod,
		type DeliveryMethodId,
		type DeliveryWarehouse,
		type OrderCreateResponse,
		type Payment
	} from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';
	import { quoteDiscountBadge } from '#lib/holiday-discount';

	const DISCLAIMER_VERSION = '2026-11-01';

	let ready = $state(false);
	let cities = $state<DeliveryCity[]>([]);
	let warehouses = $state<DeliveryWarehouse[]>([]);
	let quote = $state<CartQuote | null>(null);
	let newYearDeadline = $state<string | null>(null);
	const estimateText = $derived(deliveryEstimateText(quote, newYearDeadline));
	let quoteError = $state<string | null>(null);
	let loadingQuote = $state(false);
	const discountBadge = $derived(quoteDiscountBadge(quote, new Date()));
	let pending = $state(false);
	let error = $state<string | null>(null);
	let errorCode = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let createdOrderId = $state<string | null>(null);
	let fieldErrors = $state<Partial<Record<CheckoutField, string>>>({});

	let name = $state('');
	let email = $state('');
	let phone = $state('');
	let methods = $state<DeliveryMethod[]>(DEFAULT_DELIVERY_METHODS);
	let deliveryType = $state<DeliveryMethodId>('branch');
	let cityQuery = $state('');
	let warehouseId = $state('');
	let pointNumber = $state('');
	let courierAddress = $state('');
	let disclaimer = $state(false);
	let paymentMethod = $state<'card' | 'bank_transfer'>('card');

	let quoteSignature = '';
	let quoteToken = 0;
	let loadedCityId = '';

	const OTHER_POINT = '__other';

	type CheckoutField = 'name' | 'phone' | 'email' | 'city' | 'point' | 'address';

	// Maps a 422 detail path from POST /orders to the input that shows it.
	function checkoutField(path: string): CheckoutField | null {
		if (path === 'customer.name' || path === 'delivery.recipientName') return 'name';
		if (path === 'customer.phone' || path === 'delivery.recipientPhone') return 'phone';
		if (path === 'customer.email') return 'email';
		if (path.startsWith('delivery.city')) return 'city';
		if (path.startsWith('delivery.warehouse')) return deliveryType === 'courier' ? 'address' : 'point';
		return null;
	}

	function clearFieldError(field: CheckoutField): void {
		if (fieldErrors[field]) fieldErrors = { ...fieldErrors, [field]: undefined };
	}
	const POINT_NUMBER = /^[1-9]\d{0,4}$/;
	const normalize = (value: string) => value.trim().toLocaleLowerCase('uk');

	// A typed city that matches the directory uses its id; any other name is sent
	// as custom:<name> and is served by a numbered branch, locker or courier.
	const knownCity = $derived(
		cities.find((item) => normalize(item.name) === normalize(cityQuery)) ?? null
	);
	const cityName = $derived(knownCity?.name ?? cityQuery.trim().replace(/\s+/g, ' '));
	const cityId = $derived(
		knownCity ? knownCity.id : cityName.length >= 2 ? `custom:${cityName}` : ''
	);
	const method = $derived(methods.find((item) => item.id === deliveryType) ?? methods[0]);
	const visibleWarehouses = $derived(warehouses.filter((item) => item.type === deliveryType));
	const warehouse = $derived(visibleWarehouses.find((item) => item.id === warehouseId) ?? null);
	const needsNumber = $derived(
		deliveryType !== 'courier' && (!knownCity || warehouseId === OTHER_POINT)
	);
	const pointLabel = $derived(deliveryType === 'parcel_locker' ? 'Поштомат' : 'Відділення');

	const deliveryPoint = $derived.by((): { id: string; name: string } | null => {
		if (!cityId) return null;
		if (deliveryType === 'courier') {
			const address = courierAddress.trim().replace(/\s+/g, ' ');
			return address.length >= 5 ? { id: 'courier', name: `Курʼєр: ${address}` } : null;
		}
		if (needsNumber) {
			const number = pointNumber.trim();
			return POINT_NUMBER.test(number)
				? { id: `${deliveryType}:${number}`, name: `${pointLabel} №${number}` }
				: null;
		}
		if (!warehouse) return null;
		// Order pages print "{cityName}, {warehouseName}", so drop the city the
		// directory address starts with.
		const prefix = `${cityName}, `;
		const street = warehouse.address.startsWith(prefix)
			? warehouse.address.slice(prefix.length)
			: warehouse.address;
		return { id: warehouse.id, name: `${warehouse.name}, ${street}` };
	});
	const deliveryPointId = $derived(deliveryPoint?.id ?? '');
	const blocking = $derived(
		quote?.warnings.some((warning) => BLOCKING_WARNINGS.includes(warning.code)) ?? false
	);
	const canSubmit = $derived(
		ready &&
			!pending &&
			createdOrderId === null &&
			!blocking &&
			Boolean(session.user) &&
			cart.items.length > 0 &&
			quote !== null &&
			name.trim().length > 0 &&
			email.trim().length > 0 &&
			phone.trim().length > 0 &&
			deliveryPoint !== null &&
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
					items: cart.items.map(cartItemPayload),
					...(cityId && deliveryPointId ? { delivery: { cityId, warehouseId: deliveryPointId } } : {})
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
		const next = `${cartSignature(cart.items)}|${cityId}|${deliveryPointId}`;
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

			const [cityResult, methodResult, configResult] = await Promise.allSettled([
				api<{ items: DeliveryCity[] }>('/delivery/cities?limit=50'),
				api<{ items: DeliveryMethod[] }>('/delivery/methods'),
				api<{ holiday?: HolidayConfig }>('/config')
			]);
			newYearDeadline = resolveDeadline(
				configResult.status === 'fulfilled' ? configResult.value.holiday : undefined,
				new Date()
			);
			cities = cityResult.status === 'fulfilled' ? cityResult.value.items : [];
			if (methodResult.status === 'fulfilled' && methodResult.value.items.length > 0) {
				methods = methodResult.value.items;
			}
			ready = true;
		})();
	});

	$effect(() => {
		const id = knownCity?.id ?? '';
		if (id === loadedCityId) return;
		loadedCityId = id;
		warehouseId = '';
		warehouses = [];
		if (id) void loadWarehouses(id);
	});

	async function loadWarehouses(id: string): Promise<void> {
		try {
			const result = await api<{ items: DeliveryWarehouse[] }>(
				`/delivery/warehouses?cityId=${encodeURIComponent(id)}`
			);
			if (id === loadedCityId) warehouses = result.items;
		} catch {
			if (id === loadedCityId) warehouses = [];
		}
	}

	function selectDeliveryType(type: DeliveryMethodId): void {
		deliveryType = type;
		if (warehouseId !== OTHER_POINT && !warehouses.some((item) => item.id === warehouseId && item.type === type)) {
			warehouseId = '';
		}
	}

	function formatDays(item: DeliveryMethod): string {
		return item.estimatedDaysMin === item.estimatedDaysMax
			? `${item.estimatedDaysMin} дн.`
			: `${item.estimatedDaysMin}–${item.estimatedDaysMax} дн.`;
	}

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!canSubmit || !deliveryPoint || !session.user) return;

		pending = true;
		error = null;
		errorCode = null;
		requestId = null;
		fieldErrors = {};

		try {
			const created = await api<OrderCreateResponse>('/orders', {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({
					items: cart.items.map(cartItemPayload),
					customer: { name, email, phone },
					delivery: {
						cityId,
						cityName,
						warehouseId: deliveryPoint.id,
						warehouseName: deliveryPoint.name,
						recipientName: name,
						recipientPhone: phone
					},
					paymentMethod,
					disclaimerAccepted: true,
					disclaimerVersion: DISCLAIMER_VERSION
				})
			});

			createdOrderId = created.order.id;
			if (paymentMethod === 'bank_transfer') {
				// Рахунок уже виставлено разом із замовленням: платіжна сторінка не потрібна.
				cart.clear();
				await goto(`/account/orders/${created.order.id}`);
				return;
			}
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
				if (!createdOrderId && cause.status === 409) {
					// Stock or a design changed since the quote: recalculate so the
					// summary shows which lines block the order.
					error = `Кошик змінився: ${cause.message}. Перевірте позиції в підсумку або поверніться до кошика.`;
					quoteSignature = '';
					void loadQuote();
				} else if (!createdOrderId && cause.status === 422 && cause.details?.length) {
					const next: Partial<Record<CheckoutField, string>> = {};
					for (const detail of cause.details) {
						const field = checkoutField(detail.field ?? '');
						if (field && !next[field]) next[field] = detail.message;
					}
					fieldErrors = next;
					if (Object.keys(next).length > 0) error = 'Перевірте виділені поля';
				}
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
								<input name="name" autocomplete="name" required aria-invalid={Boolean(fieldErrors.name)} oninput={() => clearFieldError('name')} bind:value={name} />
								{#if fieldErrors.name}<span class="small error">{fieldErrors.name}</span>{/if}
							</label>
							<label class="field">
								Телефон
								<input name="phone" type="tel" autocomplete="tel" required aria-invalid={Boolean(fieldErrors.phone)} oninput={() => clearFieldError('phone')} bind:value={phone} />
								{#if fieldErrors.phone}<span class="small error">{fieldErrors.phone}</span>{/if}
							</label>
							<label class="field span-2">
								Email
								<input name="email" type="email" autocomplete="email" required aria-invalid={Boolean(fieldErrors.email)} oninput={() => clearFieldError('email')} bind:value={email} />
								{#if fieldErrors.email}<span class="small error">{fieldErrors.email}</span>{/if}
							</label>
						</div>
					</fieldset>

					<fieldset class="card" style="border: 1px solid var(--divider)">
						<legend class="badge badge-accent">2. Доставка Новою Поштою</legend>
						<div class="chips" role="group" aria-label="Спосіб доставки" style="margin: 1rem 0">
							{#each methods as item (item.id)}
								<button
									class:is-active={deliveryType === item.id}
									class="chip"
									type="button"
									aria-pressed={deliveryType === item.id}
									onclick={() => selectDeliveryType(item.id)}
								>
									{item.name} · {formatPrice(item.priceMinor, item.currency)}
								</button>
							{/each}
						</div>
						{#if method}
							<p class="small muted" style="margin: 0 0 1rem">
								Термін доставки: {formatDays(method)} після відправлення.
							</p>
						{/if}
						<div class="form-grid">
							<label class="field">
								Місто
								<input
									name="city"
									list="delivery-cities"
									autocomplete="address-level2"
									placeholder="Почніть вводити або оберіть"
									maxlength="80"
									required
									aria-invalid={Boolean(fieldErrors.city)}
									oninput={() => clearFieldError('city')}
									bind:value={cityQuery}
								/>
								{#if fieldErrors.city}<span class="small error">{fieldErrors.city}</span>{/if}
								<datalist id="delivery-cities">
									{#each cities as item (item.id)}
										<option value={item.name}>{item.area ? `${item.area} обл.` : ''}</option>
									{/each}
								</datalist>
							</label>

							{#if deliveryType === 'courier'}
								<label class="field">
									Адреса
									<input
										name="address"
										autocomplete="street-address"
										placeholder="Вулиця, будинок, квартира"
										maxlength="150"
										required
										disabled={!cityId}
										aria-invalid={Boolean(fieldErrors.address)}
										oninput={() => clearFieldError('address')}
										bind:value={courierAddress}
									/>
									{#if fieldErrors.address}<span class="small error">{fieldErrors.address}</span>{/if}
								</label>
							{:else if knownCity}
								<label class="field">
									{pointLabel}
									<select bind:value={warehouseId} required aria-invalid={Boolean(fieldErrors.point)} onchange={() => clearFieldError('point')}>
										<option value="">Оберіть {pointLabel.toLocaleLowerCase('uk')}</option>
										{#each visibleWarehouses as item (item.id)}
											<option value={item.id}>{item.name} — {item.address}</option>
										{/each}
										<option value={OTHER_POINT}>Інший номер…</option>
									</select>
								</label>
							{/if}

							{#if needsNumber}
								<label class="field">
									Номер {deliveryType === 'parcel_locker' ? 'поштомата' : 'відділення'}
									<input
										name="point"
										inputmode="numeric"
										placeholder="Наприклад, 12"
										maxlength="5"
										required
										disabled={!cityId}
										aria-invalid={Boolean(fieldErrors.point)}
										oninput={() => clearFieldError('point')}
										bind:value={pointNumber}
									/>
									{#if fieldErrors.point}<span class="small error">{fieldErrors.point}</span>{/if}
								</label>
							{/if}
						</div>
						{#if cityId && !knownCity}
							<p class="small muted" style="margin: 0.75rem 0 0">
								Міста «{cityName}» немає в довіднику — вкажіть номер
								{deliveryType === 'parcel_locker' ? 'поштомата' : 'відділення'} Нової Пошти або оберіть
								курʼєрську доставку.
							</p>
						{/if}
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
							<input type="radio" bind:group={paymentMethod} name="payment" value="card" />
							<span>Онлайн карткою (Visa / Mastercard) через захищену сторінку LiqPay</span>
						</label>
						<label class="checkbox" style="margin-top: 0.5rem">
							<input type="radio" bind:group={paymentMethod} name="payment" value="bank_transfer" />
							<span>Банківським переказом для компаній: рахунок-фактура PDF, оплата протягом 3 днів</span>
						</label>
						{#if paymentMethod === 'card'}
							<p class="small muted" style="margin: 0.75rem 0 0">
								Дані картки вводяться на сторінці провайдера й не проходять через наш сервер.
							</p>
						{:else}
							<p class="small muted" style="margin: 0.75rem 0 0">
								Рахунок формується за <a href="/account/company?next=/checkout">реквізитами вашої компанії</a>; його PDF
								буде на сторінці замовлення.
							</p>
						{/if}
					</fieldset>
				</div>

				<aside class="summary-panel" aria-labelledby="order-summary">
					<h2 id="order-summary" style="margin-top: 0">Ваше замовлення</h2>
					<ul class="order-list" style="margin-bottom: 1rem">
						{#each cart.items as item (cartKey(item))}
							<li class="line-item">
								<div>
									<strong>{productName({ name: item.productName })}</strong>
									<p class="small muted" style="margin: 0">{localizeVariantName(item.variantName)} · {item.quantity} шт.</p>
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
						{#if discountBadge}<span class="badge badge-accent">{discountBadge}</span>{/if}
						<dl class="totals">
							<dt>Товари ({cart.count})</dt>
							<dd>{formatPrice(quote.subtotalMinor, quote.currency)}</dd>
							<dt>Знижка</dt>
							<dd>{quote.discountMinor > 0 ? `−${formatPrice(quote.discountMinor, quote.currency)}` : formatPrice(0, quote.currency)}</dd>
							<dt>Доставка</dt>
							<dd>{cityId && deliveryPointId ? formatPrice(quote.deliveryMinor, quote.currency) : 'оберіть пункт доставки'}</dd>
						</dl>
						{#if estimateText}
							<p class="small muted" style="margin: 0.5rem 0 0">{estimateText}</p>
						{/if}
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
						{pending
							? 'Створюємо замовлення…'
							: paymentMethod === 'bank_transfer'
								? 'Підтвердити й отримати рахунок'
								: 'Підтвердити й оплатити'}
					</button>

					{#if error}
						<p class="notice notice-error" role="alert" style="margin-top: 1rem">
							{error}
							{#if errorCode === 'COMPANY_PROFILE_INCOMPLETE'}
								<a class="btn btn-secondary btn-sm" href="/account/company?next=/checkout">Заповнити реквізити</a>
							{/if}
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

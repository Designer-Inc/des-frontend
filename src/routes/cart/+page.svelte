<script lang="ts">
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import { BLOCKING_WARNINGS, cartKey, normalizeQuantity, type CartQuote } from '#lib/cart';
	import { cart } from '#lib/cart.svelte';

	let quote = $state<CartQuote | null>(null);
	let loading = $state(false);
	let error = $state<ApiError | null>(null);
	let signature = '';
	let requestToken = 0;

	const blocking = $derived(
		quote?.warnings.some((warning) => BLOCKING_WARNINGS.includes(warning.code)) ?? false
	);

	async function loadQuote(): Promise<void> {
		if (cart.items.length === 0) {
			quote = null;
			loading = false;
			return;
		}

		const token = ++requestToken;
		loading = true;
		error = null;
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
					}))
				})
			});
			if (token === requestToken) quote = result;
		} catch (cause) {
			if (token === requestToken) {
				error = cause instanceof ApiError ? cause : null;
				quote = null;
			}
		} finally {
			if (token === requestToken) loading = false;
		}
	}

	$effect(() => {
		const next = `${cart.hydrated}:${cart.items.map((item) => `${cartKey(item)}=${item.quantity}`).join('|')}`;
		if (!cart.hydrated) return;
		if (next !== signature) {
			signature = next;
			void loadQuote();
		}
	});

	onMount(() => {
		if (cart.hydrated && cart.items.length > 0 && !quote && !loading) {
			void loadQuote();
		}
	});

	function lineFor(item: { productId: string; variantId: string; designId?: string | null }) {
		return quote?.lines.find(
			(line) =>
				line.productId === item.productId &&
				line.variantId === item.variantId &&
				(line.designId ?? null) === (item.designId ?? null)
		);
	}
</script>

<svelte:head>
	<title>Кошик — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Кошик</h1>
			<p>{cart.count} шт. · ціни перевіряються на сервері</p>
		</div>
		<a class="btn btn-ghost btn-sm" href="/catalog">← Продовжити покупки</a>
	</div>

	{#if cart.items.length === 0}
		<div class="empty-state">
			<h2 style="margin: 0">Кошик порожній</h2>
			<p>Додайте товар з каталогу, щоб оформити замовлення.</p>
			<a class="btn" href="/catalog">До каталогу</a>
		</div>
	{:else}
		<div class="two-column">
			<ul class="order-list">
				{#each cart.items as item (cartKey(item))}
					{@const line = lineFor(item)}
					<li class="card" style="display: grid; gap: 1rem">
						<div style="display: flex; gap: 1rem; align-items: flex-start">
							{#if item.imageUrl}
								<img
									src={item.imageUrl}
									alt=""
									width="96"
									height="96"
									style="width: 6rem; height: 6rem; object-fit: contain; background: var(--surface); border-radius: var(--radius-sm)"
								/>
							{:else}
								<div
									aria-hidden="true"
									style="width: 6rem; height: 6rem; display: grid; place-items: center; background: var(--surface); border-radius: var(--radius-sm); font-size: 2rem; color: var(--subtle)"
								>
									{item.productName.charAt(0)}
								</div>
							{/if}
							<div style="flex: 1">
								<h2 style="font-size: 1.1rem; margin: 0">{item.productName}</h2>
								<p class="muted small" style="margin: 0.25rem 0 0.75rem">{item.variantName}</p>
								<div style="display: flex; align-items: center; gap: 0.5rem">
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										aria-label="Зменшити кількість"
										disabled={item.quantity <= 1}
										onclick={() => cart.setQuantity(cartKey(item), item.quantity - 1)}
									>
										−
									</button>
									<span aria-live="polite" style="min-width: 2ch; text-align: center">{item.quantity}</span>
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										aria-label="Збільшити кількість"
										onclick={() =>
											cart.setQuantity(cartKey(item), normalizeQuantity(item.quantity + 1))}
									>
										+
									</button>
									<button class="btn btn-ghost btn-sm" type="button" onclick={() => cart.remove(cartKey(item))}>
										Видалити
									</button>
								</div>
							</div>
							<div style="text-align: right">
								<p style="font-weight: 700; margin: 0">
									{formatPrice(
										line?.lineTotalMinor ?? item.unitPriceMinor * item.quantity,
										item.currency
									)}
								</p>
								{#if line && line.discountPercent > 0}
									<span class="badge badge-success">−{line.discountPercent}%</span>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>

			<aside class="summary-panel" aria-labelledby="summary-title">
				<h2 id="summary-title" style="margin-top: 0">Разом</h2>

				{#if loading}
					<p class="muted">Рахуємо вартість…</p>
				{:else if error}
					<p class="notice notice-error" role="alert">
						{error.message}
						{#if error.code}<span class="meta">{error.code}</span>{/if}
						{#if error.requestId}<span class="meta">Запит: {error.requestId}</span>{/if}
					</p>
				{:else if quote}
					<dl class="totals">
						<dt>Товари ({cart.count})</dt>
						<dd>{formatPrice(quote.subtotalMinor, quote.currency)}</dd>
						<dt>Знижка</dt>
						<dd>{quote.discountMinor > 0 ? `−${formatPrice(quote.discountMinor, quote.currency)}` : formatPrice(0, quote.currency)}</dd>
						<dt>Доставка</dt>
						<dd>{quote.deliveryMinor > 0 ? formatPrice(quote.deliveryMinor, quote.currency) : 'за тарифом Нової Пошти'}</dd>
					</dl>
					<div class="total-row">
						<span>До сплати</span>
						<strong>{formatPrice(quote.totalMinor, quote.currency)}</strong>
					</div>

					{#if quote.warnings.length > 0}
						<ul style="padding-left: 1.1rem; margin: 1rem 0 0; color: var(--muted); font-size: 0.875rem">
							{#each quote.warnings as warning (warning.code + String(warning.position ?? ''))}
								<li class:error={BLOCKING_WARNINGS.includes(warning.code)}>{warning.message}</li>
							{/each}
						</ul>
					{/if}

					{#if blocking}
						<p class="notice notice-error" role="alert">Виправте попередження, щоб перейти до оформлення.</p>
						<span class="btn btn-block" aria-disabled="true">Оформити замовлення</span>
					{:else}
						<a class="btn btn-block" href="/checkout" style="margin-top: 1rem">Оформити замовлення</a>
					{/if}
				{/if}
			</aside>
		</div>
	{/if}
</main>

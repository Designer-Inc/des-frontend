<script lang="ts">
	import { localizeVariantName, productName } from '#lib/i18n-catalog';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import { BLOCKING_WARNINGS, cartItemPayload, cartKey, cartSignature, normalizeQuantity, type CartQuote } from '#lib/cart';
	import { cart } from '#lib/cart.svelte';
	import PersonalizationPanel from '#lib/components/PersonalizationPanel.svelte';
	import { quoteDiscountBadge } from '#lib/holiday-discount';

	let quote = $state<CartQuote | null>(null);
	const discountBadge = $derived(quoteDiscountBadge(quote, new Date()));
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
					items: cart.items.map(cartItemPayload)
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
		const next = `${cart.hydrated}:${cartSignature(cart.items)}`;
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

	function lineFor(item: {
		productId: string;
		variantId: string;
		designId?: string | null;
		isSample?: boolean;
	}) {
		return quote?.lines.find(
			(line) =>
				line.productId === item.productId &&
				line.variantId === item.variantId &&
				(line.designId ?? null) === (item.designId ?? null) &&
				line.isSample === Boolean(item.isSample)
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
					<li class="card cart-item">
						<div class="cart-item-row">
							{#if item.imageUrl}
								<img
									src={item.imageUrl}
									alt=""
									width="96"
									height="96"
									class="cart-item-media"
								/>
							{:else}
								<div
									aria-hidden="true"
									class="cart-item-placeholder"
								>
									{productName({ name: item.productName }).charAt(0)}
								</div>
							{/if}
							<div class="cart-item-info">
								<h2 class="cart-item-title">{productName({ name: item.productName })}</h2>
								<p class="muted small cart-item-variant">{localizeVariantName(item.variantName)}</p>
								{#if item.isSample}<span class="badge">Пробний зразок · 1 шт.</span>{/if}
								<div class="cart-controls">
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										aria-label="Зменшити кількість"
										disabled={item.quantity <= 1 || Boolean(item.personalization) || item.isSample}
										title={item.isSample ? 'Зразок завжди 1 шт.' : item.personalization ? 'Кількість дорівнює кількості імен' : undefined}
										onclick={() => cart.setQuantity(cartKey(item), item.quantity - 1)}
									>
										−
									</button>
									<span class="cart-qty" aria-live="polite">{item.quantity}</span>
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										aria-label="Збільшити кількість"
										disabled={Boolean(item.personalization) || item.isSample}
										title={item.isSample ? 'Зразок завжди 1 шт.' : item.personalization ? 'Кількість дорівнює кількості імен' : undefined}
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
							<div class="cart-item-price">
								<p class="cart-item-total">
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
						<PersonalizationPanel {item} />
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
					{#if discountBadge}<span class="badge badge-accent">{discountBadge}</span>{/if}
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

<style>
	.cart-item {
		display: grid;
		gap: 1rem;
	}

	.cart-item-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 1rem;
	}

	.cart-item-media,
	.cart-item-placeholder {
		flex: 0 0 auto;
		width: 6rem;
		height: 6rem;
		border-radius: var(--radius-sm);
		background: var(--surface);
	}

	.cart-item-media {
		object-fit: contain;
	}

	.cart-item-placeholder {
		display: grid;
		place-items: center;
		font-size: 2rem;
		color: var(--subtle);
	}

	.cart-item-info {
		flex: 1 1 12rem;
		min-width: 0;
	}

	.cart-item-title {
		margin: 0;
		font-size: 1.1rem;
	}

	.cart-item-variant {
		margin: 0.25rem 0 0.75rem;
	}

	.cart-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.cart-qty {
		min-width: 2ch;
		text-align: center;
	}

	.cart-item-price {
		margin-left: auto;
		text-align: right;
	}

	.cart-item-total {
		margin: 0;
		font-weight: 700;
	}

	@media (max-width: 640px) {
		.cart-item-row {
			display: grid;
			grid-template-columns: 6rem minmax(0, 1fr);
			gap: 0.75rem 1rem;
			align-items: start;
		}

		.cart-item-media,
		.cart-item-placeholder {
			grid-row: 1 / span 2;
		}

		.cart-item-info,
		.cart-item-price {
			grid-column: 2;
		}

		.cart-item-price {
			margin-left: 0;
			text-align: left;
		}
	}
</style>

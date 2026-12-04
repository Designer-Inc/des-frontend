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

<main id="main" class="cart">
	<h1>Кошик</h1>

	{#if cart.items.length === 0}
		<p class="empty">Кошик порожній.</p>
		<a class="button" href="/catalog">До каталогу</a>
	{:else}
		<div class="layout">
			<ul class="items">
				{#each cart.items as item (cartKey(item))}
					{@const line = lineFor(item)}
					<li class="item">
						{#if item.imageUrl}
							<img src={item.imageUrl} alt="" width="96" height="96" />
						{:else}
							<div class="thumb" aria-hidden="true">{item.productName.charAt(0)}</div>
						{/if}
						<div class="info">
							<p class="name">{item.productName}</p>
							<p class="variant">{item.variantName}</p>
							<div class="quantity">
								<button
									type="button"
									aria-label="Зменшити кількість"
									onclick={() =>
										cart.setQuantity(cartKey(item), normalizeQuantity(item.quantity - 1))}
								>
									−
								</button>
								<span aria-live="polite">{item.quantity}</span>
								<button
									type="button"
									aria-label="Збільшити кількість"
									onclick={() =>
										cart.setQuantity(cartKey(item), normalizeQuantity(item.quantity + 1))}
								>
									+
								</button>
							</div>
						</div>
						<div class="line">
							<p class="line-price">
								{formatPrice(line?.lineTotalMinor ?? item.unitPriceMinor * item.quantity, item.currency)}
							</p>
							{#if line && line.discountPercent > 0}
								<p class="discount">−{line.discountPercent}%</p>
							{/if}
							<button class="remove" type="button" onclick={() => cart.remove(cartKey(item))}>
								Видалити
							</button>
						</div>
					</li>
				{/each}
			</ul>

			<aside class="summary" aria-labelledby="summary-title">
				<h2 id="summary-title">Разом</h2>

				{#if loading}
					<p class="muted">Рахуємо вартість…</p>
				{:else if error}
					<p class="error" role="alert">
						{error.message}
						{#if error.code}
							<span class="code">{error.code}</span>
						{/if}
						{#if error.requestId}
							<span class="request">Запит: {error.requestId}</span>
						{/if}
					</p>
				{:else if quote}
					<dl class="totals">
						<dt>Товари ({cart.count})</dt>
						<dd>{formatPrice(quote.subtotalMinor, quote.currency)}</dd>
						<dt>Знижка</dt>
						<dd>{quote.discountMinor > 0 ? `−${formatPrice(quote.discountMinor, quote.currency)}` : '0 ₴'}</dd>
						<dt>Доставка</dt>
						<dd>{quote.deliveryMinor > 0 ? formatPrice(quote.deliveryMinor, quote.currency) : 'за тарифом Нової Пошти'}</dd>
					</dl>
					<p class="total">
						<span>До сплати</span>
						<strong>{formatPrice(quote.totalMinor, quote.currency)}</strong>
					</p>

					{#if quote.warnings.length > 0}
						<ul class="warnings">
							{#each quote.warnings as warning (warning.code + String(warning.position ?? ''))}
								<li class:blocking={BLOCKING_WARNINGS.includes(warning.code)}>{warning.message}</li>
							{/each}
						</ul>
					{/if}

					{#if blocking}
						<p class="error" role="alert">Виправте попередження, щоб перейти до оформлення.</p>
					{/if}

					{#if blocking}
						<span class="button disabled" aria-disabled="true">Оформити замовлення</span>
					{:else}
						<a class="button" href="/checkout">Оформити замовлення</a>
					{/if}
					<a class="secondary" href="/catalog">Продовжити покупки</a>
				{/if}
			</aside>
		</div>
	{/if}
</main>

<style>
	.cart {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	h1 {
		font-size: 2rem;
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
		gap: 1rem;
	}

	.item {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr) auto;
		gap: 1rem;
		padding-bottom: 1rem;
		border-bottom: 1px solid #e4e4e4;
	}

	.item img,
	.thumb {
		width: 6rem;
		height: 6rem;
		border-radius: 0.75rem;
		object-fit: cover;
		background: #f2f2f2;
	}

	.thumb {
		display: grid;
		place-items: center;
		font-size: 2rem;
		color: #888888;
	}

	.name {
		font-weight: 600;
		margin: 0;
	}

	.variant {
		color: #555555;
		margin: 0.25rem 0 0.75rem;
	}

	.quantity {
		display: inline-flex;
		align-items: center;
		border: 1px solid #111111;
		border-radius: 0.5rem;
	}

	.quantity button {
		border: 0;
		background: transparent;
		font-size: 1.125rem;
		padding: 0.25rem 0.75rem;
		cursor: pointer;
	}

	.quantity span {
		min-width: 2ch;
		text-align: center;
	}

	.line {
		text-align: right;
	}

	.line-price {
		font-weight: 600;
		margin: 0;
	}

	.discount {
		color: #166534;
		margin: 0.25rem 0;
	}

	.remove {
		border: 0;
		background: transparent;
		color: #555555;
		cursor: pointer;
		text-decoration: underline;
		padding: 0;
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

	.totals {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.5rem;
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

	.warnings {
		padding-left: 1.25rem;
		color: #92400e;
	}

	.warnings .blocking {
		color: #b91c1c;
	}

	.button {
		display: block;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		text-align: center;
		text-decoration: none;
	}

	.button.disabled {
		background: #999999;
		cursor: not-allowed;
	}

	.secondary {
		display: block;
		margin-top: 0.75rem;
		text-align: center;
		color: inherit;
	}

	.empty {
		color: #555555;
	}

	.muted {
		color: #555555;
	}

	.error {
		color: #b91c1c;
	}

	.code,
	.request {
		display: block;
		font-size: 0.75rem;
		color: #555555;
	}

	@media (max-width: 48rem) {
		.layout {
			grid-template-columns: 1fr;
		}

		.item {
			grid-template-columns: 4.5rem minmax(0, 1fr);
		}

		.item img,
		.thumb {
			width: 4.5rem;
			height: 4.5rem;
		}

		.line {
			grid-column: 2;
			text-align: left;
		}

		.summary {
			position: static;
		}
	}
</style>

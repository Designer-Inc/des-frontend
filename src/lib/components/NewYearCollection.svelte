<script lang="ts">
	import { onMount } from 'svelte';
	import { productPath, type ProductSummary } from '#lib/catalog';
	import {
		dayMonth,
		deadlineEnd,
		formatCountdown,
		isDeadlineOpen,
		resolveDeadline,
		type HolidayConfig
	} from '#lib/holiday';
	import { productArt } from '#lib/product-art';

	let { products, holiday }: { products: ProductSummary[]; holiday: HolidayConfig | null } =
		$props();

	const picks = $derived(products.slice(0, 3));
	// SSR renders the date only; the ticking countdown starts after hydration.
	let now = $state<Date | null>(null);
	const deadline = $derived(resolveDeadline(holiday, now ?? new Date()));
	const open = $derived(isDeadlineOpen(deadline, now ?? new Date()));

	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(timer);
	});
</script>

<section class="section" aria-labelledby="new-year-title">
	<div class="section-head">
		<div>
			<h2 id="new-year-title">Новорічна колекція</h2>
			<p class="muted">Святкові принти на футболках, чашках і худі — подарунок, якого немає в магазинах.</p>
		</div>
		<a class="btn btn-ghost btn-sm" href="/designs">Усі дизайни →</a>
	</div>

	{#if deadline && open}
		<p class="ny-banner">
			<strong>Замовте до {dayMonth(deadline)} — доставимо до Нового року</strong>
			{#if now}
				<span class="ny-countdown">
					Залишилось <time datetime={deadlineEnd(deadline).toISOString()}>{formatCountdown(deadlineEnd(deadline).getTime() - now.getTime())}</time>
				</span>
			{/if}
		</p>
	{/if}

	<ul class="product-grid">
		<li>
			<a class="product-card" href="/designs">
				<div class="product-card-media">
					<img src="/mockups/merry-christmas.png" alt="Футболка з принтом Merry Christmas" loading="lazy" width="287" height="288" />
				</div>
				<div class="product-card-body">
					<span class="product-card-category">Готові дизайни</span>
					<span class="product-card-name">Святкові принти спільноти</span>
				</div>
			</a>
		</li>
		{#each picks as product (product.id)}
			<li>
				<a class="product-card" href={productPath(product)}>
					<div class="product-card-media">
						<img src={product.coverImageUrl ?? productArt(product)} alt={product.name} loading="lazy" width="600" height="600" />
					</div>
					<div class="product-card-body">
						<span class="product-card-category">Під ваш святковий принт</span>
						<span class="product-card-name">{product.name}</span>
					</div>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	.ny-banner {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		align-items: center;
		justify-content: space-between;
		margin: 0 0 1.25rem;
		padding: 0.9rem 1.25rem;
		border: 1px solid var(--divider);
		border-left: 4px solid var(--festive-red, var(--accent));
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.ny-countdown {
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.ny-countdown time {
		color: var(--text);
		font-weight: 600;
	}
</style>

<script lang="ts">
	import { designPath, type DesignSummary } from '#lib/designs';
	import { formatPrice, productPath } from '#lib/catalog';
	import DesignPreview from '#lib/components/DesignPreview.svelte';
	import { productArt } from '#lib/product-art';
	import { productName } from '#lib/i18n-catalog';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function designArt(design: DesignSummary): string {
		return design.baseProduct ? productArt(design.baseProduct) : '/mockups/tshirt.png';
	}
</script>

<svelte:head>
	<title>{data.q ? `Пошук «${data.q}»` : 'Пошук'} — Дизайнер</title>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Пошук</h1>
			<p>Товари та авторські дизайни за одним запитом.</p>
		</div>
		<form class="filters-row" action="/search" method="get" style="margin: 0">
			<label class="field">
				Що шукаємо?
				<input name="q" type="search" value={data.q} maxlength="100" placeholder="напр. худі, кіт, мінімалізм" />
			</label>
			<button class="btn" type="submit">Знайти</button>
		</form>
	</div>

	{#if !data.q}
		<p class="muted">Введіть запит, щоб побачити товари й дизайни.</p>
	{:else}
		<section aria-labelledby="products-title">
			<h2 id="products-title">Товари</h2>
			{#if !data.products || data.products.length === 0}
				<p class="muted">Товарів за цим запитом немає.</p>
			{:else}
				<ul class="product-grid">
					{#each data.products as product (product.id)}
						<li>
							<a class="product-card" href={productPath(product)}>
								<div class="product-card-media">
									<img src={product.coverImageUrl ?? productArt(product)} alt={productName(product)} loading="lazy" />
								</div>
								<div class="product-card-body">
									<span class="product-card-name">{productName(product)}</span>
									<span class="product-card-price">{formatPrice(product.basePriceMinor, product.currency)}</span>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section aria-labelledby="designs-title">
			<h2 id="designs-title">Дизайни</h2>
			{#if !data.designs || data.designs.items.length === 0}
				<p class="muted">Дизайнів за цим запитом немає.</p>
			{:else}
				<ul class="design-grid">
					{#each data.designs.items as design (design.id)}
						<li>
							<a class="design-card" href={designPath(design)}>
								<DesignPreview
									canvas={design.canvas}
									product={design.baseProduct ?? { slug: '', name: 'Товар' }}
									art={designArt(design)}
								/>
								<strong>{design.title ?? 'Без назви'}</strong>
								<span class="muted small">{design.author.fullName}</span>
							</a>
						</li>
					{/each}
				</ul>
				<a class="btn btn-secondary btn-sm" href={`/designs?q=${encodeURIComponent(data.q)}`}>
					Усі дизайни за запитом
				</a>
			{/if}
		</section>
	{/if}
</main>

<style>
	section {
		margin-top: 1.5rem;
	}

	.design-grid {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		gap: 1rem;
	}

	.design-card {
		display: grid;
		gap: 0.35rem;
		color: inherit;
		text-decoration: none;
	}
</style>

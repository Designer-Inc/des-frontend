<script lang="ts">
	import { formatPrice } from '#lib/catalog';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const cover = $derived(product.images[0]?.url ?? product.coverImageUrl ?? null);
</script>

<svelte:head>
	<title>{product.name} — Дизайнер</title>
	{#if product.description}
		<meta name="description" content={product.description} />
	{/if}
</svelte:head>

<main id="main" class="product">
	<a class="back" href="/catalog">← Каталог</a>

	<div class="layout">
		{#if cover}
			<img src={cover} alt={product.images[0]?.alt ?? product.name} width="480" height="480" />
		{:else}
			<div class="placeholder" aria-hidden="true">{product.name.charAt(0)}</div>
		{/if}

		<div class="info">
			{#if product.category}
				<p class="category">{product.category.name}</p>
			{/if}
			<h1>{product.name}</h1>
			<p class="price">{formatPrice(product.basePriceMinor, product.currency)}</p>

			{#if product.description}
				<p>{product.description}</p>
			{/if}

			{#if product.isCustomizable}
				<a class="customize" href="/editor/{product.id}">Кастомізувати</a>
			{/if}
		</div>
	</div>
</main>

<style>
	.product {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	.back {
		color: inherit;
	}

	.layout {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: 2rem;
		margin-top: 1rem;
	}

	img,
	.placeholder {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		border-radius: 0.5rem;
		background: #f2f2f2;
	}

	.placeholder {
		display: grid;
		place-items: center;
		font-size: 5rem;
		color: #888888;
	}

	.category {
		color: #555555;
		margin: 0;
	}

	.price {
		font-size: 1.5rem;
		font-weight: 600;
	}

	.customize {
		display: inline-block;
		padding: 0.75rem 1.5rem;
		background: #111111;
		color: #ffffff;
		border-radius: 0.5rem;
		text-decoration: none;
	}
</style>

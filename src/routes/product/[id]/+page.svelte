<script lang="ts">
	import { formatPrice, type ProductVariant } from '#lib/catalog';
	import VariantPicker from '#lib/components/VariantPicker.svelte';
	import { activeVariants, defaultVariant, isInStock } from '#lib/variants';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const variants = $derived(activeVariants(product.variants));

	let picked = $state<ProductVariant | undefined>(undefined);
	// Falls back to the default when the pick belongs to another product (client navigation).
	const selected = $derived(
		picked && variants.some((v) => v.id === picked?.id) ? picked : defaultVariant(variants)
	);

	const cover = $derived(
		selected?.mockupUrl ?? product.images[0]?.url ?? product.coverImageUrl ?? null
	);
	// Display price of the chosen variant (base + delta, FR-20); the cart quote stays authoritative.
	const priceMinor = $derived(product.basePriceMinor + (selected?.priceDeltaMinor ?? 0));
	const canCustomize = $derived(!selected || isInStock(selected));
	const editorHref = $derived(
		selected ? `/editor/${product.id}?variant=${selected.id}` : `/editor/${product.id}`
	);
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
			<div
				class="placeholder"
				aria-hidden="true"
				style:background={selected?.colorHex}
				style:color={selected ? 'transparent' : undefined}
			>
				{product.name.charAt(0)}
			</div>
		{/if}

		<div class="info">
			{#if product.category}
				<p class="category">{product.category.name}</p>
			{/if}
			<h1>{product.name}</h1>
			<p class="price">{formatPrice(priceMinor, product.currency)}</p>

			{#if product.description}
				<p>{product.description}</p>
			{/if}

			{#if variants.length > 0}
				<VariantPicker {variants} bind:selected={() => selected, (v) => (picked = v)} />
			{/if}

			{#if product.isCustomizable}
				{#if canCustomize}
					<a class="customize" href={editorHref}>Кастомізувати</a>
				{:else}
					<span class="customize disabled" aria-disabled="true">Кастомізувати</span>
				{/if}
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

	.customize.disabled {
		background: #999999;
		cursor: not-allowed;
	}

	.placeholder {
		border: 1px solid #dddddd;
		transition: background-color 0.2s;
	}
</style>

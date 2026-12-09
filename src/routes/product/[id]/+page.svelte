<script lang="ts">
	import { formatPrice, type ProductVariant } from '#lib/catalog';
	import { cart } from '#lib/cart.svelte';
	import VariantPicker from '#lib/components/VariantPicker.svelte';
	import { productArt, variantArt } from '#lib/product-art';
	import { activeVariants, defaultVariant, isInStock } from '#lib/variants';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const variants = $derived(activeVariants(product.variants));

	let picked = $state<ProductVariant | undefined>(undefined);
	const selected = $derived(
		picked && variants.some((v) => v.id === picked?.id) ? picked : defaultVariant(variants)
	);

	const art = $derived(
		selected ? variantArt(product, selected.colorName) : productArt(product)
	);
	const priceMinor = $derived(product.basePriceMinor + (selected?.priceDeltaMinor ?? 0));
	const canCustomize = $derived(!selected || isInStock(selected));
	const editorHref = $derived(
		selected ? `/editor/${product.id}?variant=${selected.id}` : `/editor/${product.id}`
	);

	let added = $state(false);

	function addToCart(): void {
		if (!selected) return;
		cart.add({
			productId: product.id,
			variantId: selected.id,
			quantity: 1,
			productName: product.name,
			variantName: `${selected.colorName} / ${selected.size}`,
			unitPriceMinor: priceMinor,
			currency: product.currency,
			imageUrl: art
		});
		added = true;
	}
</script>

<svelte:head>
	<title>{product.name} — Дизайнер</title>
	{#if product.description}
		<meta name="description" content={product.description} />
	{/if}
</svelte:head>

<main id="main" class="page">
	<a class="btn btn-ghost btn-sm" href="/catalog">← Каталог</a>

	<div class="product-layout">
		<div class="product-visual">
			<img src={art} alt={product.name} width="640" height="800" />
		</div>

		<div class="product-info">
			{#if product.category}
				<span class="badge">{product.category.name}</span>
			{/if}
			<h1 style="margin: 0">{product.name}</h1>
			<p class="price" style="margin: 0">{formatPrice(priceMinor, product.currency)}</p>

			{#if product.description}
				<p class="muted">{product.description}</p>
			{/if}

			{#if variants.length > 0}
				<div class="card-flat">
					<VariantPicker {variants} bind:selected={() => selected, (v) => (picked = v)} />
					{#if selected}
						<p class="small muted" style="margin: 0">
							Залишок: {selected.stockQuantity} шт. · SKU {selected.sku}
						</p>
					{/if}
				</div>
			{/if}

			<div class="product-actions">
				<button class="btn" type="button" onclick={addToCart} disabled={!selected || !canCustomize}>
					Додати в кошик
				</button>
				{#if product.isCustomizable}
					{#if canCustomize}
						<a class="btn btn-secondary" href={editorHref}>Відкрити конструктор</a>
					{:else}
						<span class="btn btn-secondary" aria-disabled="true">Конструктор недоступний</span>
					{/if}
				{/if}
			</div>

			{#if added}
				<p class="notice" role="status">
					Товар у кошику. <a href="/cart">Перейти до кошика</a>
				</p>
			{/if}

			{#if product.printAreas.length > 0}
				<div class="card-flat">
					<h2 style="font-size: 1rem; margin-bottom: 0.5rem">Зони друку</h2>
					<ul class="small muted" style="margin: 0; padding-left: 1.1rem">
						{#each product.printAreas as area (area.id)}
							<li>{area.name}: {area.widthMm} × {area.heightMm} мм, мін. {area.minDpi} DPI</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	</div>
</main>

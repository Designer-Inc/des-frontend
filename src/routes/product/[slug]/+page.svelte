<script lang="ts">
	import { page } from '$app/state';
	import { categoryPath, formatPrice, productPath, type ProductVariant } from '#lib/catalog';
	import { cart } from '#lib/cart.svelte';
	import DesignPreview from '#lib/components/DesignPreview.svelte';
	import VariantPicker from '#lib/components/VariantPicker.svelte';
	import { designPath, type DesignList, type DesignSummary } from '#lib/designs';
	import { productArt, variantArt } from '#lib/product-art';
	import { printAreaName, productName, variantLabel } from '#lib/i18n-catalog';
	import { jsonLdScript } from '#lib/seo';
	import { activeVariants, defaultVariant, isInStock } from '#lib/variants';
	import { productDiscountBadge } from '#lib/holiday-discount';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const name = $derived(productName(product));
	const variants = $derived(activeVariants(product.variants));
	const designs = $derived(data.designs as DesignList);
	const discountBadge = $derived(
		productDiscountBadge(data.holidayDiscount, product.discountTiers, new Date())
	);

	function designArt(design: DesignSummary): string {
		return design.baseProduct ? productArt(design.baseProduct) : productArt(product);
	}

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
	const canonicalUrl = $derived(new URL(productPath(product), page.url.origin).href);
	const artUrl = $derived(new URL(art, page.url.origin).href);
	// Link previews use the default variant's mockup, not the one picked on the page.
	const ogImageUrl = $derived(
		new URL(product.coverImageUrl ?? productArt(product), page.url.origin).href
	);
	const ogTitle = $derived(`${product.name} — Дизайнер`);
	const description = $derived(
		product.description ??
			`${product.name} з власним принтом: створіть дизайн у конструкторі й замовте друк з доставкою Новою Поштою.`
	);
	const breadcrumbs = $derived([
		{
			'@type': 'ListItem',
			position: 1,
			name: 'Головна',
			item: new URL('/', page.url.origin).href
		},
		{
			'@type': 'ListItem',
			position: 2,
			name: 'Каталог',
			item: new URL('/catalog', page.url.origin).href
		},
		...(product.category
			? [
					{
						'@type': 'ListItem',
						position: 3,
						name: product.category.name,
						item: new URL(categoryPath(product.category), page.url.origin).href
					}
				]
			: []),
		{
			'@type': 'ListItem',
			position: product.category ? 4 : 3,
			name,
			item: canonicalUrl
		}
	]);
	const schema = $derived(
		jsonLdScript({
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'Product',
					name,
					url: canonicalUrl,
					image: [artUrl],
					...(product.description ? { description: product.description } : {}),
					...(product.category ? { category: product.category.name } : {}),
					brand: { '@type': 'Brand', name: 'Дизайнер' },
					offers: {
						'@type': 'Offer',
						url: canonicalUrl,
						price: (priceMinor / 100).toFixed(2),
						priceCurrency: product.currency,
						availability: variants.some(isInStock)
							? 'https://schema.org/InStock'
							: 'https://schema.org/OutOfStock',
						itemCondition: 'https://schema.org/NewCondition'
					}
				},
				{ '@type': 'BreadcrumbList', itemListElement: breadcrumbs }
			]
		})
	);

	let added = $state(false);

	function addToCart(): void {
		if (!selected) return;
		cart.add({
			productId: product.id,
			variantId: selected.id,
			quantity: 1,
			productName: name,
			variantName: variantLabel(selected),
			unitPriceMinor: priceMinor,
			currency: product.currency,
			imageUrl: art
		});
		added = true;
	}

	function addSample(): void {
		if (!selected) return;
		cart.add({
			productId: product.id,
			variantId: selected.id,
			quantity: 1,
			isSample: true,
			productName: name,
			variantName: `${variantLabel(selected)} · зразок`,
			unitPriceMinor: priceMinor,
			currency: product.currency,
			imageUrl: art
		});
		added = true;
	}
</script>

<svelte:head>
	<title>{name} — Дизайнер</title>
	{#if product.description}
		<meta name="description" content={product.description} />
	{:else}
		<meta name="description" content={description} />
	{/if}
	<link rel="canonical" href={canonicalUrl} />
	<meta property="og:type" content="product" />
	<meta property="og:site_name" content="Дизайнер" />
	<meta property="og:title" content={ogTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:image" content={ogImageUrl} />
	{@html schema}
</svelte:head>

<main id="main" class="page">
	<a class="btn btn-ghost btn-sm" href="/catalog">← Каталог</a>

	<div class="product-layout">
		<div class="product-visual">
			<img src={art} alt={name} width="640" height="800" />
		</div>

		<div class="product-info">
			{#if product.category}
				<a class="badge" href={categoryPath(product.category)}>{product.category.name}</a>
			{/if}
			<h1 style="margin: 0">{name}</h1>
			<p class="price" style="margin: 0">{formatPrice(priceMinor, product.currency)}</p>

			{#if product.description}
				<p class="muted">{product.description}</p>
			{/if}
			{#if discountBadge}
				<span class="badge badge-accent">{discountBadge}</span>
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
				<button class="btn btn-secondary" type="button" onclick={addSample} disabled={!selected || !canCustomize}>
					Замовити зразок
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
							<li>{printAreaName(area.name)}: {area.widthMm} × {area.heightMm} мм, мін. {area.minDpi} DPI</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	</div>

	{#if designs.items.length > 0}
		<section class="section" aria-labelledby="designs-title">
			<div class="section-head">
				<div>
					<h2 id="designs-title">Готові дизайни для цього товару</h2>
					<p class="muted">Можна замовити як є або взяти за основу.</p>
				</div>
				<a class="btn btn-ghost btn-sm" href={`/designs?productId=${product.id}`}>Усі дизайни →</a>
			</div>
			<ul class="design-strip">
				{#each designs.items as design (design.id)}
					<li>
						<a class="design-tile" href={designPath(design)}>
							<DesignPreview
								canvas={design.canvas}
								product={design.baseProduct ?? { slug: product.slug, name }}
								art={designArt(design)}
							/>
							<span>{design.title ?? 'Без назви'}</span>
							<span class="muted small">{design.author.fullName}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	.design-strip {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 1rem;
	}

	.design-tile {
		display: grid;
		gap: 0.35rem;
		color: inherit;
		text-decoration: none;
	}
</style>

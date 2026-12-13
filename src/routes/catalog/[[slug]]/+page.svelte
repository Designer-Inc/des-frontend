<script lang="ts">
	import { page } from '$app/state';
	import { catalogPath, formatPrice, productPath, type Category } from '#lib/catalog';
	import { productArt } from '#lib/product-art';
	import { productName } from '#lib/i18n-catalog';
	import { jsonLdScript } from '#lib/seo';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(data.products.total / data.products.limit)));
	const heading = $derived(data.q ? 'Результати пошуку' : (data.category?.name ?? 'Каталог'));
	const canonical = $derived(
		page.url.origin + catalogPath(data.category, { page: data.products.page })
	);
	const itemList = $derived(
		jsonLdScript({
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			itemListElement: data.products.items.map((product, index) => ({
				'@type': 'ListItem',
				position: index + 1,
				url: new URL(productPath(product), page.url.origin).href,
				name: productName(product)
			}))
		})
	);

	function href(patch: { page?: number; category?: Category | null; sort?: string }): string {
		return catalogPath(patch.category === undefined ? data.category : patch.category, {
			q: data.q,
			sort: patch.sort ?? data.sort,
			page: patch.page
		});
	}
</script>

<svelte:head>
	<title>{data.q ? `Пошук «${data.q}»` : heading} — Дизайнер</title>
	<meta
		name="description"
		content={data.category?.description ??
			'Футболки, худі, чашки, постери й екосумки для власного дизайну'}
	/>
	<link rel="canonical" href={canonical} />
	{#if data.q}
		<meta name="robots" content="noindex, follow" />
	{:else if data.products.items.length > 0}
		{@html itemList}
	{/if}
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>{heading}</h1>
			<p>
				{#if data.q}
					За запитом «{data.q}»
				{:else if data.category?.description}
					{data.category.description}
				{:else}
					Обери товар і перейди до конструктора
				{/if}
				· {data.products.total} товарів
			</p>
		</div>
		<form class="filters-row" action={catalogPath(data.category)} method="get" style="margin: 0">
			{#if data.q}<input type="hidden" name="q" value={data.q} />{/if}
			<label class="field">
				Сортування
				<select name="sort" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
					<option value="newest" selected={data.sort === 'newest'}>Нові</option>
					<option value="price_asc" selected={data.sort === 'price_asc'}>Дешевші</option>
					<option value="price_desc" selected={data.sort === 'price_desc'}>Дорожчі</option>
					<option value="popular" selected={data.sort === 'popular'}>Популярні</option>
				</select>
			</label>
		</form>
	</div>

	<div class="catalog-layout">
		<aside class="filter-panel" aria-label="Фільтри">
			<div class="filter-group">
				<h2>Пошук</h2>
				<form action={catalogPath(data.category)} method="get">
					{#if data.sort !== 'newest'}<input type="hidden" name="sort" value={data.sort} />{/if}
					<label class="field">
						<span class="visually-hidden">Запит</span>
						<input name="q" type="search" placeholder="Назва товару" value={data.q} />
					</label>
					<button class="btn btn-block btn-sm" type="submit" style="margin-top: 0.5rem">
						Знайти
					</button>
				</form>
			</div>

			<div class="filter-group">
				<h2>Категорії</h2>
				<ul class="category-list">
					<li>
						<a href={href({ category: null, page: 1 })} aria-current={!data.category ? 'page' : undefined}>
							Усі
						</a>
					</li>
					{#each data.categories as category (category.id)}
						<li>
							<a
								href={href({ category, page: 1 })}
								aria-current={data.category?.id === category.id ? 'page' : undefined}
							>
								{category.name}
							</a>
						</li>
					{/each}
				</ul>
			</div>

			<div class="filter-group">
				<h2>Довідка</h2>
				<p class="small muted" style="margin: 0">
					Усі товари можна персоналізувати в конструкторі. Ціни вказані за базовий варіант.
				</p>
			</div>
		</aside>

		<section aria-label="Товари">
			{#if data.products.items.length === 0}
				<div class="empty-state">
					<h2 style="margin: 0">Нічого не знайдено</h2>
					<p>Спробуйте інший запит або скиньте фільтри.</p>
					<a class="btn" href="/catalog">Скинути фільтри</a>
				</div>
			{:else}
				<ul class="product-grid">
					{#each data.products.items as product, index (product.id)}
						<li class="reveal" style:--i={index}>
							<a class="product-card" href={productPath(product)}>
								<div class="product-card-media">
									<img
										src={product.coverImageUrl ?? productArt(product)}
										alt={productName(product)}
										loading="lazy"
										width="600"
										height="600"
									/>
								</div>
								<div class="product-card-body">
									{#if product.category}
										<span class="product-card-category">{product.category.name}</span>
									{/if}
									<span class="product-card-name">{productName(product)}</span>
									<span class="product-card-price">
										{formatPrice(product.basePriceMinor, product.currency)}
									</span>
								</div>
							</a>
						</li>
					{/each}
				</ul>

				{#if totalPages > 1}
					<nav class="pagination" aria-label="Сторінки каталогу">
						{#if data.products.page > 1}
							<a class="btn btn-secondary btn-sm" href={href({ page: data.products.page - 1 })}>
								← Попередня
							</a>
						{/if}
						<span class="muted small">Сторінка {data.products.page} з {totalPages}</span>
						{#if data.products.hasMore}
							<a class="btn btn-secondary btn-sm" href={href({ page: data.products.page + 1 })}>
								Наступна →
							</a>
						{/if}
					</nav>
				{/if}
			{/if}
		</section>
	</div>
</main>

<style>
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>

<script lang="ts">
	import { formatPrice } from '#lib/catalog';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const totalPages = $derived(
		Math.max(1, Math.ceil(data.products.total / data.products.limit))
	);

	function pageHref(page: number): string {
		const params = new URLSearchParams();
		if (data.categoryId) params.set('category', data.categoryId);
		if (page > 1) params.set('page', String(page));
		const qs = params.toString();
		return qs ? `/catalog?${qs}` : '/catalog';
	}
</script>

<svelte:head>
	<title>Каталог — Дизайнер</title>
	<meta name="description" content="Футболки, худі, кружки та інші товари для власного дизайну" />
</svelte:head>

<main id="main" class="catalog">
	<h1>Каталог</h1>

	{#if data.categories.length > 0}
		<nav aria-label="Категорії">
			<ul class="categories">
				<li>
					<a href="/catalog" aria-current={data.categoryId ? undefined : 'page'}>Усі</a>
				</li>
				{#each data.categories as category (category.id)}
					<li>
						<a
							href="/catalog?category={category.id}"
							aria-current={data.categoryId === category.id ? 'page' : undefined}
						>
							{category.name}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}

	{#if data.products.items.length === 0}
		<p class="empty">Товарів поки немає.</p>
	{:else}
		<ul class="grid">
			{#each data.products.items as product (product.id)}
				<li>
					<a class="card" href="/product/{product.id}">
						{#if product.coverImageUrl}
							<img src={product.coverImageUrl} alt={product.name} loading="lazy" width="320" height="320" />
						{:else}
							<div class="placeholder" aria-hidden="true">{product.name.charAt(0)}</div>
						{/if}
						<span class="name">{product.name}</span>
						<span class="price">{formatPrice(product.basePriceMinor, product.currency)}</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	{#if totalPages > 1}
		<nav class="pagination" aria-label="Сторінки каталогу">
			{#if data.products.page > 1}
				<a href={pageHref(data.products.page - 1)} rel="prev">← Попередня</a>
			{/if}
			<span>Сторінка {data.products.page} з {totalPages}</span>
			{#if data.products.hasMore}
				<a href={pageHref(data.products.page + 1)} rel="next">Наступна →</a>
			{/if}
		</nav>
	{/if}
</main>

<style>
	.catalog {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1rem;
		font-family: system-ui, sans-serif;
	}

	.categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		list-style: none;
		padding: 0;
	}

	.categories a {
		display: inline-block;
		padding: 0.25rem 0.75rem;
		border: 1px solid #111111;
		border-radius: 999px;
		color: inherit;
		text-decoration: none;
	}

	.categories a[aria-current='page'] {
		background: #111111;
		color: #ffffff;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 1rem;
		list-style: none;
		padding: 0;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		color: inherit;
		text-decoration: none;
	}

	.card img,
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
		font-size: 3rem;
		color: #888888;
	}

	.name {
		font-weight: 600;
	}

	.pagination {
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: center;
		margin-top: 2rem;
	}

	.empty {
		color: #555555;
	}
</style>

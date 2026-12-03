<script lang="ts">
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const SORT_LABELS = {
		newest: "Спочатку нові",
		price_asc: "Дешевші",
		price_desc: "Дорожчі",
		popular: "Популярні"
	} as const;

	const filtered = $derived(Boolean(data.categoryId));

	function listHref(params: { categoryId?: string; sort?: string; page?: number }): string {
		const query = new URLSearchParams();
		const categoryId = params.categoryId ?? data.categoryId;
		const sort = params.sort ?? data.sort;
		const page = params.page ?? 1;

		if (categoryId) query.set("categoryId", categoryId);
		if (sort !== "newest") query.set("sort", sort);
		if (page > 1) query.set("page", String(page));

		const search = query.toString();
		return search ? `/catalog?${search}` : "/catalog";
	}

	function formatPrice(amountMinor: number, currency: string): string {
		return new Intl.NumberFormat("uk-UA", {
			style: "currency",
			currency,
			minimumFractionDigits: 0
		}).format(amountMinor / 100);
	}
</script>

<svelte:head>
	<title>Каталог — Дизайнер</title>
	<meta name="description" content="Каталог базових товарів для друку власного дизайну" />
</svelte:head>

<main id="main" class="page">
	<header class="page-header">
		<h1>Каталог</h1>
		<p>Оберіть товар і створіть на ньому власний дизайн.</p>
	</header>

	{#if !data.products}
		<div class="state" role="alert">
			<h2>Каталог тимчасово недоступний</h2>
			<p>Спробуйте оновити сторінку за хвилину.</p>
		</div>
	{:else}
		<div class="toolbar">
			<nav class="categories" aria-label="Категорії">
				<a href={listHref({ categoryId: "" })} aria-current={filtered ? undefined : "page"}>Усі</a>
				{#each data.categories as category (category.id)}
					<a
						href={listHref({ categoryId: category.id })}
						aria-current={data.categoryId === category.id ? "page" : undefined}
					>
						{category.name}
					</a>
				{/each}
			</nav>

			<form method="GET" class="sorting">
				{#if data.categoryId}
					<input type="hidden" name="categoryId" value={data.categoryId} />
				{/if}
				<label for="sort">Сортування</label>
				<select id="sort" name="sort">
					{#each Object.entries(SORT_LABELS) as [value, label] (value)}
						<option {value} selected={data.sort === value}>{label}</option>
					{/each}
				</select>
				<button type="submit">Застосувати</button>
			</form>
		</div>

		{#if data.products.items.length === 0}
			<div class="state">
				{#if filtered}
					<h2>Нічого не знайдено</h2>
					<p>У цій категорії ще немає товарів.</p>
					<a class="action" href="/catalog">Показати всі товари</a>
				{:else}
					<h2>Каталог порожній</h2>
					<p>Товари з’являться тут, щойно адміністратор їх додасть.</p>
				{/if}
			</div>
		{:else}
			<ul class="grid">
				{#each data.products.items as product (product.id)}
					<li>
						<article class="card">
							<div class="cover">
								{#if product.coverImageUrl}
									<img src={product.coverImageUrl} alt="" loading="lazy" />
								{:else}
									<span>Без фото</span>
								{/if}
							</div>
							<h2>{product.name}</h2>
							{#if product.category}
								<p class="meta">{product.category.name}</p>
							{/if}
							<p class="price">{formatPrice(product.basePriceMinor, product.currency)}</p>
						</article>
					</li>
				{/each}
			</ul>

			{#if data.page > 1 || data.products.hasMore}
				<nav class="paging" aria-label="Сторінки каталогу">
					{#if data.page > 1}
						<a href={listHref({ page: data.page - 1 })}>Назад</a>
					{/if}
					<span>Сторінка {data.page}</span>
					{#if data.products.hasMore}
						<a href={listHref({ page: data.page + 1 })}>Далі</a>
					{/if}
				</nav>
			{/if}
		{/if}
	{/if}
</main>

<style>
	.page {
		max-width: 72rem;
		margin: 0 auto;
		padding: 2rem 1.5rem 4rem;
	}

	.page-header h1 {
		margin: 0 0 0.5rem;
		font-size: 2rem;
	}

	.page-header p {
		margin: 0 0 2rem;
		color: #555555;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1.5rem;
	}

	.categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.categories a {
		padding: 0.375rem 0.875rem;
		border: 1px solid #d4d4d4;
		border-radius: 999px;
		color: #111111;
		text-decoration: none;
	}

	.categories a[aria-current="page"] {
		border-color: #111111;
		background: #111111;
		color: #ffffff;
	}

	.sorting {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.sorting select {
		padding: 0.375rem 0.5rem;
		border: 1px solid #d4d4d4;
		background: #ffffff;
		font: inherit;
	}

	.sorting button,
	.action {
		padding: 0.375rem 0.875rem;
		border: 1px solid #111111;
		background: #111111;
		color: #ffffff;
		font: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		height: 100%;
	}

	.cover {
		display: flex;
		align-items: center;
		justify-content: center;
		aspect-ratio: 1;
		margin-bottom: 0.5rem;
		background: #f2f2f2;
		color: #888888;
	}

	.cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.card h2 {
		margin: 0;
		font-size: 1rem;
	}

	.meta {
		margin: 0;
		color: #777777;
		font-size: 0.875rem;
	}

	.price {
		margin: 0.25rem 0 0;
		font-weight: 600;
	}

	.state {
		padding: 3rem 1.5rem;
		border: 1px dashed #d4d4d4;
		text-align: center;
	}

	.state h2 {
		margin: 0 0 0.5rem;
		font-size: 1.25rem;
	}

	.state p {
		margin: 0 0 1.25rem;
		color: #555555;
	}

	.paging {
		display: flex;
		gap: 1rem;
		justify-content: center;
		align-items: center;
		margin-top: 2.5rem;
	}

	.paging a {
		color: #111111;
	}
</style>

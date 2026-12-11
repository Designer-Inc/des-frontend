<script lang="ts">
	import { page } from '$app/state';
	import DesignPreview from '#lib/components/DesignPreview.svelte';
	import { designPath, type DesignSummary } from '#lib/designs';
	import { productArt } from '#lib/product-art';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(data.designs.total / data.designs.limit)));

	function href(patch: { page?: number; sort?: string; q?: string }): string {
		const query = new URLSearchParams();
		const q = patch.q ?? data.q;
		if (q) query.set('q', q);
		if (data.productId) query.set('productId', data.productId);
		query.set('sort', patch.sort ?? data.sort);
		if ((patch.page ?? 1) > 1) query.set('page', String(patch.page));
		return `/designs?${query}`;
	}

	function art(design: DesignSummary): string {
		return design.baseProduct ? productArt(design.baseProduct) : '/mockups/tshirt.png';
	}
</script>

<svelte:head>
	<title>Авторські дизайни — Дизайнер</title>
	<meta
		name="description"
		content="Готові авторські принти. Візьміть дизайн за основу або замовте річ як є."
	/>
	<link rel="canonical" href={page.url.origin + href({ page: 1 })} />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Авторські дизайни</h1>
			<p>Готові принти від авторів платформи. Візьміть за основу або замовте як є.</p>
		</div>
		<form class="filters-row" action="/designs" method="get" style="margin: 0">
			{#if data.productId}<input type="hidden" name="productId" value={data.productId} />{/if}
			<label class="field">
				Пошук
				<input name="q" type="search" value={data.q} maxlength="100" placeholder="Назва дизайну" />
			</label>
			<label class="field">
				Сортування
				<select name="sort" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
					<option value="newest" selected={data.sort === 'newest'}>Нові</option>
					<option value="popular" selected={data.sort === 'popular'}>Популярні</option>
				</select>
			</label>
			<button class="btn" type="submit">Знайти</button>
		</form>
	</div>

	{#if data.designs.items.length === 0}
		<div class="empty-state">
			<h2>Дизайнів поки немає</h2>
			<p>Автори ще не опублікували роботи. Створіть свою в конструкторі.</p>
			<a class="btn" href="/catalog">До каталогу</a>
		</div>
	{:else}
		<p class="muted">Знайдено {data.designs.total} дизайнів</p>
		<ul class="design-grid">
			{#each data.designs.items as design (design.id)}
				<li>
					<a class="design-card" href={designPath(design)}>
						<div class="design-card-media">
							<DesignPreview
								canvas={design.canvas}
								product={design.baseProduct ?? { slug: '', name: 'Товар' }}
								art={art(design)}
							/>
						</div>
						<div class="design-card-body">
							<strong>{design.title ?? 'Без назви'}</strong>
							<span class="muted small">{design.author.fullName}</span>
							<span class="muted small">{design.orderCount} замовлень</span>
						</div>
					</a>
				</li>
			{/each}
		</ul>

		{#if data.designs.total > data.designs.limit}
			<nav class="pagination" aria-label="Сторінки">
				{#if data.designs.page > 1}
					<a class="btn btn-secondary btn-sm" href={href({ page: data.designs.page - 1 })}>← Попередня</a>
				{/if}
				<span class="muted small">Сторінка {data.designs.page} з {totalPages}</span>
				{#if data.designs.hasMore}
					<a class="btn btn-secondary btn-sm" href={href({ page: data.designs.page + 1 })}>Наступна →</a>
				{/if}
			</nav>
		{/if}
	{/if}
</main>

<style>
	.design-grid {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 1rem;
	}

	.design-card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		color: inherit;
		text-decoration: none;
	}

	.design-card-media {
		overflow: hidden;
		border: 1px solid var(--divider);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	.design-card-body {
		display: grid;
		gap: 0.15rem;
	}

	.pagination {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}
</style>

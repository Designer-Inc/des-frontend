<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { productPath } from '#lib/catalog';
	import DesignPreview from '#lib/components/DesignPreview.svelte';
	import type { DesignCanvas } from '#lib/design-preview';
	import { formatDate } from '#lib/orders';
	import { productArt } from '#lib/product-art';
	import { restoreSession, session } from '#lib/session.svelte';

	interface DesignDetail {
		id: string;
		title: string | null;
		description: string | null;
		tags: string[];
		status: string;
		canvas: DesignCanvas;
		baseProduct: { id: string; name: string; slug: string } | null;
		author: { id: string; fullName: string };
		updatedAt: string;
		publishedAt: string | null;
		viewCount: number;
		orderCount: number;
		copiesCount: number;
	}

	const STATUS_LABELS: Record<string, string> = {
		draft: 'Чернетка',
		pending_moderation: 'На модерації',
		published: 'Опублікований',
		rejected: 'Відхилений',
		hidden: 'Прихований',
		archived: 'Архів'
	};

	let design = $state<DesignDetail | null>(null);
	let error = $state<string | null>(null);
	let loading = $state(true);

	const art = $derived(
		design?.baseProduct ? productArt(design.baseProduct) : '/mockups/tshirt.png'
	);
	const editable = $derived(
		!!design &&
			!!session.user &&
			design.author.id === session.user.id &&
			['draft', 'rejected'].includes(design.status)
	);

	onMount(() => {
		void (async () => {
			await restoreSession();
			try {
				design = await api<DesignDetail>(
					`/designs/${encodeURIComponent(page.params.id ?? '')}`
				);
			} catch (cause) {
				error =
					cause instanceof ApiError
						? cause.status === 404
							? 'Макет не знайдено або він ще не опублікований'
							: cause.message
						: 'Не вдалося завантажити макет';
			} finally {
				loading = false;
			}
		})();
	});
</script>

<svelte:head>
	<title>{design?.title ?? 'Макет'} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<a class="btn btn-ghost btn-sm" href="/account/designs">← Мої дизайни</a>

	{#if loading}
		<p class="muted">Завантаження…</p>
	{:else if error}
		<p class="notice notice-error" role="alert">{error}</p>
	{:else if design}
		<div class="design-layout">
			<div class="design-visual">
				<DesignPreview canvas={design.canvas} product={design.baseProduct ?? { slug: '', name: 'Товар' }} {art} />
			</div>

			<div class="design-info">
				<div class="page-head" style="margin-bottom: 0; align-items: start">
					<div style="display: grid; gap: 0.5rem">
						<span class={`badge status-${design.status}`}>{STATUS_LABELS[design.status] ?? design.status}</span>
						<h1 style="margin: 0">{design.title ?? 'Без назви'}</h1>
						<p style="margin: 0">
							{design.baseProduct?.name ?? 'Товар'} · {design.author.fullName}
						</p>
					</div>
				</div>

				{#if design.description}
					<p>{design.description}</p>
				{/if}

				<dl class="info">
					<dt>Оновлено</dt>
					<dd>{formatDate(design.updatedAt)}</dd>
					{#if design.publishedAt}
						<dt>Опубліковано</dt>
						<dd>{formatDate(design.publishedAt)}</dd>
					{/if}
					<dt>Перегляди</dt>
					<dd>{design.viewCount}</dd>
					<dt>Замовлення</dt>
					<dd>{design.orderCount}</dd>
				</dl>

				{#if design.tags.length > 0}
					<ul class="chips" style="padding: 0; margin: 0">
						{#each design.tags as tag (tag)}
							<li class="chip">{tag}</li>
						{/each}
					</ul>
				{/if}

				<div class="design-actions">
					{#if editable && design.baseProduct}
						<a class="btn" href={`/editor/${design.baseProduct.id}?design=${design.id}`}>
							Редагувати
						</a>
					{/if}
					{#if design.baseProduct}
						<a class="btn btn-secondary" href={productPath(design.baseProduct)}>
							До товару
						</a>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</main>

<style>
	.design-layout {
		display: grid;
		grid-template-columns: minmax(18rem, 24rem) 1fr;
		gap: 2rem;
		align-items: start;
		margin-top: 1rem;
	}

	@media (max-width: 48rem) {
		.design-layout {
			grid-template-columns: 1fr;
		}
	}

	.design-visual {
		overflow: hidden;
		border: 1px solid var(--divider);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	.design-info {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.design-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>

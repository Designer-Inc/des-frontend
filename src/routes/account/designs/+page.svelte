<script lang="ts">
	import { productName } from '#lib/i18n-catalog';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { formatDate } from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';

	interface Design {
		id: string;
		title: string | null;
		status: string;
		baseProduct: { id: string; name: string } | null;
		updatedAt: string;
	}

	interface DesignList {
		items: Design[];
		total: number;
	}

	const STATUS_LABELS: Record<string, string> = {
		draft: 'Чернетка',
		pending_moderation: 'На модерації',
		published: 'Опублікований',
		rejected: 'Відхилений',
		hidden: 'Прихований',
		archived: 'Архів'
	};

	let ready = $state(false);
	let loading = $state(true);
	let designs = $state<Design[]>([]);
	let error = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			const result = await api<DesignList>('/designs/mine?limit=50');
			designs = result.items;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити дизайни';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/designs')}`, {
					replaceState: true
				});
				return;
			}
			ready = true;
			await load();
		})();
	});

	async function remove(design: Design): Promise<void> {
		if (!confirm('Видалити чернетку?')) return;
		try {
			await api(`/designs/${design.id}`, { method: 'DELETE' });
			designs = designs.filter((item) => item.id !== design.id);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося видалити дизайн';
		}
	}
</script>

<svelte:head>
	<title>Мої дизайни — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Мої дизайни</h1>
			<p>Чернетки, опубліковані макети й замовлення з них.</p>
		</div>
		<a class="btn btn-ghost btn-sm" href="/catalog">← До каталогу</a>
	</div>

	{#if !ready || loading}
		<p class="muted">Завантаження…</p>
	{:else if error}
		<p class="notice notice-error" role="alert">{error}</p>
	{:else if designs.length === 0}
		<div class="empty-state">
			<h2 style="margin: 0">Дизайнів поки немає</h2>
			<p>Відкрийте картку товару й створіть макет у конструкторі.</p>
			<a class="btn" href="/catalog">До каталогу</a>
		</div>
	{:else}
		<ul class="order-list">
			{#each designs as design (design.id)}
				<li class="order-card">
					<div>
						<h2>{design.title ?? 'Без назви'}</h2>
						<p>
							{design.baseProduct ? productName(design.baseProduct) : 'Товар'} · {formatDate(design.updatedAt)}
						</p>
						<span class={`badge status-${design.status}`}>{STATUS_LABELS[design.status] ?? design.status}</span>
					</div>
					<div class="design-card-actions">
						<a class="btn btn-secondary btn-sm" href={`/designs/${design.id}`}>Переглянути</a>
						{#if design.baseProduct && ['draft', 'rejected'].includes(design.status)}
							<a class="btn btn-sm" href={`/editor/${design.baseProduct.id}?design=${design.id}`}>
								Редагувати
							</a>
						{/if}
					</div>
					{#if design.status === 'draft' || design.status === 'rejected'}
						<button class="btn btn-danger btn-sm" type="button" onclick={() => void remove(design)}>
							Видалити
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</main>

<style>
	.design-card-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>

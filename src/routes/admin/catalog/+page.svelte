<script lang="ts">
	import { api } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import Pager from '#lib/components/Pager.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { errorText, queryString, type Paged } from '#lib/staff';
	import { onMount } from 'svelte';

	interface ProductSummary {
		id: string;
		name: string;
		slug: string;
		category?: { id: string; name: string };
		basePriceMinor: number;
		currency: string;
		coverImageUrl?: string | null;
		fabricType?: string | null;
		isActive: boolean;
	}

	let q = $state('');
	let includeInactive = $state(true);
	let page = $state(1);
	let list = $state<Paged<ProductSummary> | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<Paged<ProductSummary>>(
				`/admin/products${queryString({ q: q.trim(), includeInactive, page, limit: 20 })}`
			);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити товари');
			list = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function apply(event: SubmitEvent): void {
		event.preventDefault();
		page = 1;
		void load();
	}

	async function deactivate(product: ProductSummary): Promise<void> {
		if (!confirm(`Деактивувати «${product.name}»? Товар зникне з каталогу, замовлення збережуться.`)) return;
		busyId = product.id;
		error = null;
		notice = null;
		try {
			await api(`/admin/products/${product.id}`, { method: 'DELETE' });
			notice = `«${product.name}» деактивовано`;
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося деактивувати товар');
		} finally {
			busyId = null;
		}
	}
</script>

<StaffPage area="admin" title="Каталог" lead="Товари, варіанти, зони друку, фото й знижки.">
	{#snippet actions()}
		<a class="btn btn-secondary" href="/admin/catalog/categories">Категорії</a>
		<a class="btn" href="/admin/catalog/new">+ Новий товар</a>
	{/snippet}

	<form class="filters-row" onsubmit={apply}>
		<label class="field">
			Пошук
			<input bind:value={q} type="search" placeholder="Назва або slug" />
		</label>
		<label class="checkbox">
			<input type="checkbox" bind:checked={includeInactive} />
			<span>Показати неактивні</span>
		</label>
		<button class="btn" type="submit">Застосувати</button>
	</form>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading && !list}
		<p class="muted">Завантажуємо…</p>
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>Товарів не знайдено.</p></div>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th></th>
						<th>Товар</th>
						<th>Категорія</th>
						<th>Ціна</th>
						<th>Статус</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each list.items as product (product.id)}
						<tr>
							<td class="thumb-cell">
								{#if product.coverImageUrl}
									<img class="thumb" src={product.coverImageUrl} alt="" loading="lazy" />
								{:else}
									<span class="thumb thumb-empty" aria-hidden="true"></span>
								{/if}
							</td>
							<td>
								<strong>{product.name}</strong>
								<div class="muted small">{product.slug}{product.fabricType ? ` · ${product.fabricType}` : ''}</div>
							</td>
							<td>{product.category?.name ?? '—'}</td>
							<td>{formatPrice(product.basePriceMinor, product.currency)}</td>
							<td>
								<span class={`badge ${product.isActive ? 'badge-success' : ''}`}>{product.isActive ? 'Активний' : 'Неактивний'}</span>
							</td>
							<td class="row-actions">
								<a class="btn btn-secondary btn-sm" href={`/admin/catalog/${product.id}`}>Редагувати</a>
								{#if product.isActive}
									<button class="btn btn-ghost btn-sm" type="button" disabled={busyId === product.id} onclick={() => void deactivate(product)}>
										Деактивувати
									</button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<Pager
			meta={list}
			onpage={(next) => {
				page = next;
				void load();
			}}
		/>
	{/if}
</StaffPage>

<style>
	.thumb-cell {
		width: 3.5rem;
		padding-right: 0;
	}

	.thumb {
		display: block;
		width: 2.75rem;
		height: 2.75rem;
		object-fit: cover;
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1px solid var(--divider);
	}
</style>

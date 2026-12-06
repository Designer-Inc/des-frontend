<script lang="ts">
	import { api } from '#lib/api';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { errorText } from '#lib/staff';
	import { onMount } from 'svelte';

	interface Category {
		id: string;
		name: string;
		slug: string;
		description?: string | null;
		position: number;
		isActive: boolean;
	}

	let items = $state<Category[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	let editing = $state<string | null>(null);
	let form = $state({ name: '', slug: '', description: '', position: '0', isActive: true });
	let creating = $state(false);

	async function load(): Promise<void> {
		loading = true;
		try {
			items = (await api<{ items: Category[] }>('/admin/categories')).items;
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити категорії');
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function startCreate(): void {
		editing = null;
		creating = true;
		form = { name: '', slug: '', description: '', position: String(items.length), isActive: true };
	}

	function startEdit(category: Category): void {
		creating = false;
		editing = category.id;
		form = {
			name: category.name,
			slug: category.slug,
			description: category.description ?? '',
			position: String(category.position),
			isActive: category.isActive
		};
	}

	function cancel(): void {
		creating = false;
		editing = null;
	}

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const position = Number(form.position);
		if (!Number.isInteger(position) || position < 0) {
			error = 'Порядок: ціле число від 0';
			return;
		}
		busyId = editing ?? 'new';
		error = null;
		notice = null;
		const body = {
			name: form.name.trim(),
			...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
			description: form.description.trim() || null,
			position,
			isActive: form.isActive
		};
		try {
			if (editing) {
				await api(`/admin/categories/${editing}`, { method: 'PATCH', body: JSON.stringify(body) });
				notice = 'Категорію збережено';
			} else {
				await api('/admin/categories', { method: 'POST', body: JSON.stringify(body) });
				notice = 'Категорію створено';
			}
			cancel();
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти категорію');
		} finally {
			busyId = null;
		}
	}

	async function deactivate(category: Category): Promise<void> {
		if (!confirm(`Деактивувати категорію «${category.name}»?`)) return;
		busyId = category.id;
		error = null;
		notice = null;
		try {
			await api(`/admin/categories/${category.id}`, { method: 'DELETE' });
			notice = `«${category.name}» деактивовано`;
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося деактивувати категорію');
		} finally {
			busyId = null;
		}
	}
</script>

<StaffPage area="admin" title="Категорії" lead="Категорію з активними товарами деактивувати не можна: спершу перенесіть або вимкніть товари.">
	{#snippet actions()}
		<a class="btn btn-ghost" href="/admin/catalog">← До товарів</a>
		<button class="btn" type="button" onclick={startCreate}>+ Категорія</button>
	{/snippet}

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if creating || editing}
		<form class="card category-form" onsubmit={(event) => void submit(event)}>
			<h2>{editing ? 'Редагувати категорію' : 'Нова категорія'}</h2>
			<div class="form-grid">
				<label class="field">
					Назва
					<input bind:value={form.name} required minlength="2" maxlength="100" />
				</label>
				<label class="field">
					Slug (необовʼязково)
					<input bind:value={form.slug} maxlength="80" placeholder="t-shirts" />
				</label>
				<label class="field span-2">
					Опис
					<textarea bind:value={form.description} rows="2" maxlength="1000"></textarea>
				</label>
				<label class="field">
					Порядок
					<input bind:value={form.position} inputmode="numeric" />
				</label>
				<label class="checkbox">
					<input type="checkbox" bind:checked={form.isActive} />
					<span>Активна</span>
				</label>
			</div>
			<div class="form-actions">
				<button class="btn" type="submit" disabled={busyId !== null}>Зберегти</button>
				<button class="btn btn-ghost" type="button" onclick={cancel}>Скасувати</button>
			</div>
		</form>
	{/if}

	{#if loading}
		<p class="muted">Завантажуємо…</p>
	{:else if items.length === 0}
		<div class="empty-state"><p>Категорій ще немає.</p></div>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Порядок</th>
						<th>Назва</th>
						<th>Slug</th>
						<th>Статус</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each items as category (category.id)}
						<tr>
							<td>{category.position}</td>
							<td>
								<strong>{category.name}</strong>
								{#if category.description}<div class="muted small">{category.description}</div>{/if}
							</td>
							<td>{category.slug}</td>
							<td>
								<span class={`badge ${category.isActive ? 'badge-success' : ''}`}>{category.isActive ? 'Активна' : 'Неактивна'}</span>
							</td>
							<td class="row-actions">
								<button class="btn btn-secondary btn-sm" type="button" onclick={() => startEdit(category)}>Редагувати</button>
								{#if category.isActive}
									<button class="btn btn-ghost btn-sm" type="button" disabled={busyId === category.id} onclick={() => void deactivate(category)}>
										Деактивувати
									</button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</StaffPage>

<style>
	.category-form {
		margin-bottom: 1.5rem;
	}

	.category-form h2 {
		margin-top: 0;
	}
</style>

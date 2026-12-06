<script lang="ts">
	import { api } from '#lib/api';
	import { actionLabel, type AuditLog, type AuditLogList } from '#lib/admin';
	import Pager from '#lib/components/Pager.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { formatDate } from '#lib/orders';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const ENTITIES = [
		{ value: '', label: 'Усі' },
		{ value: 'user', label: 'Користувачі' },
		{ value: 'product', label: 'Товари' },
		{ value: 'category', label: 'Категорії' },
		{ value: 'variant', label: 'Варіанти' },
		{ value: 'design', label: 'Дизайни' },
		{ value: 'order', label: 'Замовлення' }
	];

	let entityType = $state('');
	let from = $state('');
	let page = $state(1);
	let list = $state<AuditLogList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let openId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<AuditLogList>(
				`/admin/audit-logs${queryString({
					entityType,
					from: from ? new Date(`${from}T00:00:00`).toISOString() : '',
					page,
					limit: 20
				})}`
			);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити журнал');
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

	function json(value: unknown): string {
		return JSON.stringify(value, null, 2);
	}

	function toggle(log: AuditLog): void {
		openId = openId === log.id ? null : log.id;
	}
</script>

<StaffPage area="admin" title="Журнал дій" lead="Хто й коли змінював ролі, статуси, каталог. Записи не редагуються.">
	<form class="filters-row" onsubmit={apply}>
		<label class="field">
			Обʼєкт
			<select bind:value={entityType}>
				{#each ENTITIES as item (item.value)}
					<option value={item.value}>{item.label}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			Починаючи з
			<input type="date" bind:value={from} />
		</label>
		<button class="btn" type="submit">Застосувати</button>
	</form>

	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading && !list}
		<p class="muted">Завантажуємо…</p>
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>Записів немає.</p></div>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Час</th>
						<th>Хто</th>
						<th>Дія</th>
						<th>Обʼєкт</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each list.items as log (log.id)}
						<tr>
							<td>{formatDate(log.createdAt)}</td>
							<td>{log.actor?.fullName ?? 'Система'}</td>
							<td>{actionLabel(log.action)}</td>
							<td>
								{log.entityType}
								{#if log.entityId}<span class="muted small">{log.entityId.slice(0, 8)}</span>{/if}
							</td>
							<td>
								{#if log.before || log.after}
									<button
										class="btn btn-ghost btn-sm"
										type="button"
										aria-expanded={openId === log.id}
										onclick={() => toggle(log)}
									>
										{openId === log.id ? 'Сховати' : 'Деталі'}
									</button>
								{/if}
							</td>
						</tr>
						{#if openId === log.id}
							<tr>
								<td colspan="5" class="audit-diff">
									<div class="two-column">
										<div>
											<h3 class="small muted">До</h3>
											<pre>{log.before ? json(log.before) : '—'}</pre>
										</div>
										<div>
											<h3 class="small muted">Після</h3>
											<pre>{log.after ? json(log.after) : '—'}</pre>
										</div>
									</div>
								</td>
							</tr>
						{/if}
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
	.audit-diff {
		white-space: normal;
		background: var(--surface);
	}

	pre {
		margin: 0;
		padding: 0.75rem;
		overflow-x: auto;
		border-radius: var(--radius-sm);
		background: var(--bg);
		font-size: 0.8rem;
		line-height: 1.45;
	}
</style>

<script lang="ts">
	import { api, ApiError } from '#lib/api';
	import {
		BONUS_STATUS_LABELS,
		type AdminBonus,
		type AdminBonusList,
		type BonusStatus
	} from '#lib/bonuses';
	import { formatPrice } from '#lib/catalog';
	import Pager from '#lib/components/Pager.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { formatDate } from '#lib/orders';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const STATUSES: Array<{ value: '' | BonusStatus; label: string }> = [
		{ value: '', label: 'Усі' },
		{ value: 'accrued', label: 'Нараховано' },
		{ value: 'paid', label: 'Виплачено' },
		{ value: 'void', label: 'Скасовано' }
	];

	let status = $state<'' | BonusStatus>('');
	let page = $state(1);
	let list = $state<AdminBonusList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<AdminBonusList>(
				`/admin/author-bonuses${queryString({ status, page, limit: 20 })}`
			);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити винагороди');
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

	async function markPaid(bonus: AdminBonus): Promise<void> {
		if (!confirm(`Позначити ${formatPrice(bonus.amountMinor, 'UAH')} для ${bonus.author.fullName} виплаченими?`)) {
			return;
		}
		busyId = bonus.id;
		error = null;
		notice = null;
		try {
			await api<AdminBonus>(`/admin/author-bonuses/${bonus.id}/mark-paid`, { method: 'POST' });
			notice = `${bonus.author.fullName}: винагороду позначено виплаченою`;
			await load();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося оновити винагороду';
		} finally {
			busyId = null;
		}
	}
</script>

<StaffPage area="admin" title="Винагороди" lead="Нарахування авторів за продані дизайни. Виплата ручна, позначення потрапляє в журнал дій.">
	<form class="filters-row" onsubmit={apply}>
		<label class="field">
			Статус
			<select bind:value={status}>
				{#each STATUSES as item (item.value)}
					<option value={item.value}>{item.label}</option>
				{/each}
			</select>
		</label>
		<button class="btn" type="submit">Застосувати</button>
	</form>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading && !list}
		<p class="muted">Завантаження…</p>
	{:else if list && list.items.length === 0}
		<div class="empty-state"><p>Винагород за цим фільтром немає.</p></div>
	{:else if list}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Автор</th>
						<th>Дизайн</th>
						<th>Замовлення</th>
						<th>Сума</th>
						<th>Ставка</th>
						<th>Статус</th>
						<th>Створено</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each list.items as bonus (bonus.id)}
						<tr>
							<td>
								<strong>{bonus.author.fullName}</strong>
								<div class="muted small">{bonus.author.email}</div>
							</td>
							<td>{bonus.design.title || 'Без назви'}</td>
							<td>
								{#if bonus.order}
									<a href={`/admin/orders/${bonus.order.id}`}>{bonus.order.orderNumber}</a>
								{:else}
									<span class="muted">Немає</span>
								{/if}
							</td>
							<td>{formatPrice(bonus.amountMinor, 'UAH')}</td>
							<td>{bonus.percent}%</td>
							<td>
								<span class={`badge ${bonus.status === 'paid' ? 'badge-success' : bonus.status === 'void' ? 'badge-error' : ''}`}>
									{BONUS_STATUS_LABELS[bonus.status]}
								</span>
							</td>
							<td>
								<div>{formatDate(bonus.createdAt)}</div>
								{#if bonus.paidAt}<div class="muted small">Виплачено {formatDate(bonus.paidAt)}</div>{/if}
							</td>
							<td>
								{#if bonus.status === 'accrued'}
									<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === bonus.id} onclick={() => void markPaid(bonus)}>
										Позначити виплаченою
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

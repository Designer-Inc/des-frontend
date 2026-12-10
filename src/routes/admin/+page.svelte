<script lang="ts">
	import { api } from '#lib/api';
	import type { AdminStats } from '#lib/admin';
	import { formatPrice } from '#lib/catalog';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	let stats = $state<AdminStats | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let from = $state('');
	let to = $state('');

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			stats = await api<AdminStats>(`/admin/stats${queryString({ from, to })}`);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити дашборд');
			stats = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function apply(event: SubmitEvent): void {
		event.preventDefault();
		void load();
	}

	function reset(): void {
		from = '';
		to = '';
		void load();
	}
</script>

<StaffPage area="admin" title="Дашборд" lead="Замовлення, виторг і черги на сьогодні.">
	<form class="filters-row" onsubmit={apply}>
		<label class="field">
			Від
			<input type="date" bind:value={from} max={to || undefined} />
		</label>
		<label class="field">
			До
			<input type="date" bind:value={to} min={from || undefined} />
		</label>
		<button class="btn" type="submit">Застосувати</button>
		{#if from || to}
			<button class="btn btn-ghost" type="button" onclick={reset}>Скинути</button>
		{/if}
	</form>

	{#if error}
		<p class="notice notice-error" role="alert">{error}</p>
	{:else if loading && !stats}
		<p class="muted">Завантажуємо…</p>
	{:else if stats}
		<div class="stat-grid" aria-busy={loading}>
			<div class="stat">
				<span class="stat-label">Замовлень сьогодні</span>
				<span class="stat-value">{stats.ordersToday}</span>
			</div>
			<div class="stat">
				<span class="stat-label">Замовлень за період</span>
				<span class="stat-value">{stats.ordersMonth}</span>
			</div>
			<div class="stat">
				<span class="stat-label">Виторг за період</span>
				<span class="stat-value">{formatPrice(stats.revenueMonthMinor, 'UAH')}</span>
			</div>
			<div class="stat">
				<span class="stat-label">Середній чек</span>
				<span class="stat-value">{formatPrice(stats.aovMinor, 'UAH')}</span>
			</div>
		</div>

		<h2>Потребує уваги</h2>
		<div class="stat-grid">
			<a class="stat stat-link" class:stat-warn={stats.pendingModerationDesigns > 0} href="/moderation/designs">
				<span class="stat-label">Дизайнів на модерації</span>
				<span class="stat-value">{stats.pendingModerationDesigns}</span>
			</a>
			<a class="stat stat-link" class:stat-warn={stats.pendingModerationOrders > 0} href="/moderation/orders">
				<span class="stat-label">Замовлень на модерації</span>
				<span class="stat-value">{stats.pendingModerationOrders}</span>
			</a>
			<a class="stat stat-link" href="/admin/print">
				<span class="stat-label">Друк у черзі</span>
				<span class="stat-value">{stats.printJobsQueued}</span>
			</a>
			<a class="stat stat-link" class:stat-bad={stats.printJobsFailed > 0} href="/admin/print">
				<span class="stat-label">Друк із помилкою</span>
				<span class="stat-value">{stats.printJobsFailed}</span>
			</a>
			<a class="stat stat-link" class:stat-warn={stats.lowStockVariants > 0} href="/admin/catalog">
				<span class="stat-label">Варіантів із малим залишком</span>
				<span class="stat-value">{stats.lowStockVariants}</span>
			</a>
		</div>

		<div class="two-column">
			<section>
				<h2>Топ товарів</h2>
				{#if stats.topProducts.length === 0}
					<p class="muted">Даних за цей період немає.</p>
				{:else}
					<ol class="top-list">
						{#each stats.topProducts as item (item.id)}
							<li><span>{item.name}</span><span class="muted">{item.orders} зам.</span></li>
						{/each}
					</ol>
				{/if}
			</section>
			<section>
				<h2>Топ дизайнів</h2>
				{#if stats.topDesigns.length === 0}
					<p class="muted">Даних за цей період немає.</p>
				{:else}
					<ol class="top-list">
						{#each stats.topDesigns as item (item.id)}
							<li><span>{item.title}</span><span class="muted">{item.orders} зам.</span></li>
						{/each}
					</ol>
				{/if}
			</section>
		</div>
	{/if}
</StaffPage>

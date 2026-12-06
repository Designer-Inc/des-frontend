<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api } from '#lib/api';
	import { EARNING_LABELS, earningsByDesign, type AuthorStats, type Earnings } from '#lib/author';
	import { formatPrice } from '#lib/catalog';
	import { formatDate } from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';
	import { errorText } from '#lib/staff';

	let ready = $state(false);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let stats = $state<AuthorStats | null>(null);
	let earnings = $state<Earnings | null>(null);

	const perDesign = $derived(earnings ? earningsByDesign(earnings.items) : []);
	const currency = $derived(earnings?.currency ?? 'UAH');

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/author')}`, { replaceState: true });
				return;
			}
			ready = true;
			try {
				[stats, earnings] = await Promise.all([
					api<AuthorStats>('/users/me/stats'),
					api<Earnings>('/users/me/earnings')
				]);
			} catch (cause) {
				error = errorText(cause, 'Не вдалося завантажити статистику');
			} finally {
				loading = false;
			}
		})();
	});
</script>

<svelte:head>
	<title>Кабінет автора — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Кабінет автора</h1>
			<p>Перегляди, замовлення з вашими дизайнами та винагорода.</p>
		</div>
		<div class="head-actions">
			<a class="btn btn-secondary btn-sm" href="/account/designs">Мої дизайни</a>
			<a class="btn btn-ghost btn-sm" href="/account">← Профіль</a>
		</div>
	</div>

	{#if !ready || loading}
		<p class="muted">Завантажуємо…</p>
	{:else if error}
		<p class="notice notice-error" role="alert">{error}</p>
	{:else if stats && earnings}
		<section class="stat-grid" aria-label="Статистика">
			<div class="stat"><span class="stat-label">Дизайнів</span><strong class="stat-value">{stats.designs}</strong></div>
			<div class="stat"><span class="stat-label">Опубліковано</span><strong class="stat-value">{stats.publishedDesigns}</strong></div>
			<div class="stat"><span class="stat-label">Переглядів</span><strong class="stat-value">{stats.totalViews}</strong></div>
			<div class="stat"><span class="stat-label">Замовлень</span><strong class="stat-value">{stats.totalOrders}</strong></div>
			<div class="stat"><span class="stat-label">Продано копій</span><strong class="stat-value">{stats.totalCopies}</strong></div>
		</section>

		<section class="stat-grid" aria-label="Винагорода">
			<div class="stat"><span class="stat-label">Нараховано</span><strong class="stat-value">{formatPrice(earnings.accruedMinor, currency)}</strong></div>
			<div class="stat"><span class="stat-label">Виплачено</span><strong class="stat-value">{formatPrice(earnings.paidMinor, currency)}</strong></div>
			<div class="stat stat-accent"><span class="stat-label">До виплати</span><strong class="stat-value">{formatPrice(earnings.pendingMinor, currency)}</strong></div>
		</section>
		<p class="muted small note">
			Винагорода нараховується при оплаті замовлення від суми позиції за ставкою версії дизайну (за замовчуванням 10 %). Виплати робить команда вручну.
		</p>

		<h2>За дизайнами</h2>
		{#if perDesign.length === 0}
			<div class="empty-state"><p>Винагороди ще немає. Вона зʼявиться після першого замовлення з вашим дизайном.</p></div>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>Дизайн</th><th>Записів</th><th>Нараховано</th><th>Виплачено</th></tr>
					</thead>
					<tbody>
						{#each perDesign as row (row.designId)}
							<tr>
								<td><strong>{row.designTitle}</strong></td>
								<td>{row.count}</td>
								<td>{formatPrice(row.accruedMinor, currency)}</td>
								<td>{formatPrice(row.paidMinor, currency)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

		<h2>Історія нарахувань</h2>
		{#if earnings.items.length === 0}
			<p class="muted">Записів немає.</p>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>Дата</th><th>Дизайн</th><th>Сума</th><th>Статус</th></tr>
					</thead>
					<tbody>
						{#each earnings.items as item, index (index)}
							<tr>
								<td>{formatDate(item.createdAt)}</td>
								<td>{item.designTitle}</td>
								<td>{formatPrice(item.amountMinor, currency)}</td>
								<td>
									<span class={`badge ${item.status === 'paid' ? 'badge-success' : ''}`}>{EARNING_LABELS[item.status]}</span>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/if}
</main>

<style>
	.head-actions {
		display: flex;
		gap: 0.5rem;
	}

	.note {
		margin: 0 0 1.5rem;
	}
</style>

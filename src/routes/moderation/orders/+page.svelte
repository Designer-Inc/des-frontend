<script lang="ts">
	import { api } from '#lib/api';
	import { formatPrice } from '#lib/catalog';
	import Pager from '#lib/components/Pager.svelte';
	import ReasonForm from '#lib/components/ReasonForm.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { session } from '#lib/session.svelte';
	import type { ModerationOrder, ModerationOrderList } from '#lib/moderation';
	import { formatDate, ORDER_STATUS_LABELS } from '#lib/orders';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const TABS = [
		{ value: 'on_moderation', label: 'Очікують рішення' },
		{ value: 'in_production', label: 'Схвалені' }
	] as const;

	let status = $state<(typeof TABS)[number]['value']>('on_moderation');
	let page = $state(1);
	let list = $state<ModerationOrderList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let rejecting = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<ModerationOrderList>(`/moderation/orders${queryString({ status, page, limit: 20 })}`);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити чергу замовлень');
			list = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function pick(next: typeof status): void {
		status = next;
		page = 1;
		rejecting = null;
		notice = null;
		void load();
	}

	async function decide(order: ModerationOrder, action: 'approve' | 'reject', reason?: string): Promise<void> {
		busyId = order.id;
		error = null;
		notice = null;
		try {
			await api(`/moderation/orders/${order.id}/decision`, {
				method: 'POST',
				body: JSON.stringify({ action, ...(reason ? { reason } : {}) })
			});
			rejecting = null;
			notice =
				action === 'approve'
					? `${order.orderNumber}: схвалено, замовлення йде в друк`
					: `${order.orderNumber}: відхилено, кошти повертаються покупцю`;
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти рішення');
		} finally {
			busyId = null;
		}
	}
</script>

<StaffPage
	area="moderation"
	title="Замовлення"
	lead="Оплачені замовлення з власними макетами: перевірте макет перед друком."
>
	<div class="tabs" role="tablist" aria-label="Статус замовлень">
		{#each TABS as tab (tab.value)}
			<button
				class="chip"
				class:is-active={status === tab.value}
				type="button"
				role="tab"
				aria-selected={status === tab.value}
				onclick={() => pick(tab.value)}
			>
				{tab.label}
			</button>
		{/each}
	</div>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading}
		<p class="muted">Завантажуємо…</p>
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>Замовлень у цьому статусі немає.</p></div>
	{:else}
		<ul class="queue-list">
			{#each list.items as order (order.id)}
				<li class="queue-card">
					<div class="queue-card-media">
						{#if order.designs[0]?.previewUrl}
							<img src={order.designs[0].previewUrl} alt={`Макет: ${order.designs[0].title ?? 'без назви'}`} loading="lazy" />
						{:else}
							Без макета
						{/if}
					</div>
					<div>
						<h2>{order.orderNumber}</h2>
						<ul class="queue-meta">
							<li>{formatDate(order.createdAt)}</li>
							<li>{formatPrice(order.totalMinor, order.currency)}</li>
							<li>Позицій: {order.itemCount}</li>
							<li>
								<span class={`badge status-${order.status}`}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
							</li>
						</ul>

						{#if order.designs.length > 0}
							<ul class="chips">
								{#each order.designs as design (design.id)}
									<li class="badge">{design.title ?? 'Без назви'}</li>
								{/each}
							</ul>
						{/if}

						{#if session.has('admin:orders')}
							<p class="small">
								<a href={`/admin/orders/${order.id}`}>Відкрити замовлення</a>
							</p>
						{/if}

						{#if status === 'on_moderation'}
							<div class="queue-actions">
								<button class="btn btn-sm" type="button" disabled={busyId === order.id} onclick={() => void decide(order, 'approve')}>
									Схвалити в друк
								</button>
								<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === order.id} onclick={() => (rejecting = order.id)}>
									Відхилити…
								</button>
							</div>

							{#if rejecting === order.id}
								<ReasonForm
									label="Причина відхилення (її побачить покупець)"
									submitLabel="Відхилити й повернути кошти"
									busy={busyId === order.id}
									onsubmit={(reason) => void decide(order, 'reject', reason)}
									oncancel={() => (rejecting = null)}
								/>
							{/if}
						{/if}
					</div>
				</li>
			{/each}
		</ul>

		<Pager
			meta={list}
			onpage={(next) => {
				page = next;
				void load();
			}}
		/>
	{/if}
</StaffPage>

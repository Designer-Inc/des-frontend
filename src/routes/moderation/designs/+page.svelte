<script lang="ts">
	import { productName } from '#lib/i18n-catalog';
	import { api } from '#lib/api';
	import Pager from '#lib/components/Pager.svelte';
	import ReasonForm from '#lib/components/ReasonForm.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import {
		DESIGN_STATUS_LABELS,
		designActions,
		dpiLevel,
		type DesignStatus,
		type ModerationAction,
		type ModerationDesign,
		type ModerationDesignList
	} from '#lib/moderation';
	import { formatDate } from '#lib/orders';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const TABS: DesignStatus[] = ['pending_moderation', 'published', 'hidden', 'rejected'];

	let status = $state<DesignStatus>('pending_moderation');
	let q = $state('');
	let page = $state(1);
	let list = $state<ModerationDesignList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	// Яке рішення зараз вводиться і для якого дизайну: форма причини розкривається під карткою.
	let asking = $state<{ id: string; action: 'reject' | 'hide' } | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<ModerationDesignList>(
				`/moderation/designs${queryString({ status, q: q.trim(), page, limit: 20 })}`
			);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити чергу дизайнів');
			list = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function pick(next: DesignStatus): void {
		status = next;
		page = 1;
		asking = null;
		notice = null;
		void load();
	}

	function search(event: SubmitEvent): void {
		event.preventDefault();
		page = 1;
		void load();
	}

	async function decide(design: ModerationDesign, action: ModerationAction, reason?: string): Promise<void> {
		busyId = design.id;
		error = null;
		notice = null;
		try {
			await api<ModerationDesign>(`/moderation/designs/${design.id}/decision`, {
				method: 'POST',
				body: JSON.stringify({ action, versionId: design.versionId, ...(reason ? { reason } : {}) })
			});
			asking = null;
			notice = `«${design.title ?? 'Без назви'}»: ${DECISION_DONE[action]}`;
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти рішення');
		} finally {
			busyId = null;
		}
	}

	const DECISION_DONE: Record<ModerationAction, string> = {
		approve: 'схвалено й опубліковано',
		reject: 'відхилено, автор отримає причину',
		hide: 'приховано з каталогу',
		restore: 'повернуто в чергу модерації'
	};
</script>

<StaffPage area="moderation" title="Дизайни" lead="Перевірка прав, якості друку та вмісту перед публікацією.">
	<div class="tabs" role="tablist" aria-label="Статус дизайнів">
		{#each TABS as tab (tab)}
			<button
				class="chip"
				class:is-active={status === tab}
				type="button"
				role="tab"
				aria-selected={status === tab}
				onclick={() => pick(tab)}
			>
				{DESIGN_STATUS_LABELS[tab]}
			</button>
		{/each}
	</div>

	<form class="filters-row" onsubmit={search}>
		<label class="field">
			Пошук за назвою
			<input bind:value={q} type="search" placeholder="Назва дизайну" />
		</label>
		<button class="btn" type="submit">Знайти</button>
	</form>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading}
		<p class="muted">Завантажуємо…</p>
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>У цьому статусі дизайнів немає.</p></div>
	{:else}
		<ul class="queue-list">
			{#each list.items as design (design.id)}
				<li class="queue-card">
					<div class="queue-card-media">
						{#if design.previewUrl}
							<img src={design.previewUrl} alt={`Превʼю: ${design.title ?? 'без назви'}`} loading="lazy" />
						{:else}
							Без превʼю
						{/if}
					</div>
					<div>
						<h2>{design.title ?? 'Без назви'}</h2>
						<ul class="queue-meta">
							<li>Автор: {design.author.fullName}</li>
							<li>Товар: {productName(design.baseProduct)}</li>
							<li>
								Версія {design.versionNumber}{design.versionSource === 'order_snapshot' ? ' (знімок замовлення)' : ''}
							</li>
							<li>Оновлено {formatDate(design.updatedAt)}</li>
							<li>Перегляди {design.viewCount} · замовлення {design.orderCount}</li>
						</ul>

						{#if design.description}<p class="small">{design.description}</p>{/if}

						<ul class="dpi-list" aria-label="DPI зображень">
							{#each design.dpiInfo.images as image (image.fileId)}
								<li
									class={`badge ${dpiLevel(image.dpi) === 'ok' ? 'badge-success' : dpiLevel(image.dpi) === 'low' ? 'badge-error' : ''}`}
									title={`${image.widthPx}×${image.heightPx} px`}
								>
									{Math.round(image.dpi)} DPI
								</li>
							{:else}
								<li class="muted small">Зображень немає</li>
							{/each}
						</ul>

						<div class="chips">
							<span class="badge">{DESIGN_STATUS_LABELS[design.status]}</span>
							{#if design.reportCount > 0}
								<a class="badge badge-error" href="/moderation/reports">Скарг: {design.reportCount}</a>
							{/if}
							{#if design.rightsConfirmedAt}
								<span class="badge badge-success">Права підтверджено</span>
							{:else}
								<span class="badge badge-error">Права не підтверджено</span>
							{/if}
						</div>

						{#if design.rejectionReason}
							<p class="small error">Причина відхилення: {design.rejectionReason}</p>
						{/if}
						{#if design.hiddenReason}
							<p class="small error">Причина приховування: {design.hiddenReason}</p>
						{/if}

						<div class="queue-actions">
							{#each designActions(design.status) as action (action)}
								{#if action === 'approve'}
									<button
										class="btn btn-sm"
										type="button"
										disabled={busyId === design.id}
										onclick={() => void decide(design, 'approve')}
									>
										Схвалити
									</button>
								{:else if action === 'restore'}
									<button
										class="btn btn-sm"
										type="button"
										disabled={busyId === design.id}
										onclick={() => void decide(design, 'restore')}
									>
										Відновити
									</button>
								{:else}
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										disabled={busyId === design.id}
										onclick={() => (asking = { id: design.id, action })}
									>
										{action === 'reject' ? 'Відхилити…' : 'Приховати…'}
									</button>
								{/if}
							{/each}
						</div>

						{#if asking?.id === design.id}
							<ReasonForm
								label={asking.action === 'reject' ? 'Причина відхилення (її побачить автор)' : 'Причина приховування'}
								submitLabel={asking.action === 'reject' ? 'Відхилити дизайн' : 'Приховати дизайн'}
								busy={busyId === design.id}
								onsubmit={(reason) => void decide(design, asking!.action, reason)}
								oncancel={() => (asking = null)}
							/>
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

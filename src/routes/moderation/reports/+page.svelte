<script lang="ts">
	import { api } from '#lib/api';
	import Pager from '#lib/components/Pager.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import {
		REPORT_REASON_LABELS,
		REPORT_STATUS_LABELS,
		type Report,
		type ReportList,
		type ReportStatus
	} from '#lib/moderation';
	import { formatDate } from '#lib/orders';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const TABS: { value: ReportStatus | ''; label: string }[] = [
		{ value: 'open', label: 'Нові' },
		{ value: 'reviewing', label: 'Розглядаються' },
		{ value: 'resolved', label: 'Закриті' },
		{ value: 'dismissed', label: 'Відхилені' },
		{ value: '', label: 'Усі' }
	];

	let status = $state<ReportStatus | ''>('open');
	let page = $state(1);
	let list = $state<ReportList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let notes = $state<Record<string, string>>({});
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<ReportList>(`/moderation/reports${queryString({ status, page, limit: 20 })}`);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити скарги');
			list = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function pick(next: ReportStatus | ''): void {
		status = next;
		page = 1;
		notice = null;
		void load();
	}

	async function resolve(report: Report, action: 'dismiss' | 'hide_design'): Promise<void> {
		busyId = report.id;
		error = null;
		notice = null;
		const note = notes[report.id]?.trim();
		try {
			await api<Report>(`/moderation/reports/${report.id}/resolve`, {
				method: 'POST',
				body: JSON.stringify({ action, ...(note ? { note } : {}) })
			});
			notice =
				action === 'hide_design'
					? `Дизайн «${report.designTitle ?? 'без назви'}» приховано, скаргу закрито`
					: 'Скаргу відхилено';
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося закрити скаргу');
		} finally {
			busyId = null;
		}
	}
</script>

<StaffPage area="moderation" title="Скарги" lead="Скарги користувачів на опубліковані дизайни.">
	<div class="tabs" role="tablist" aria-label="Статус скарг">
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
		<div class="empty-state"><p>Скарг немає.</p></div>
	{:else}
		<ul class="queue-list">
			{#each list.items as report (report.id)}
				<li class="queue-card queue-card-wide">
					<div>
						<h2>{report.designTitle ?? 'Дизайн без назви'}</h2>
						<ul class="queue-meta">
							<li>{REPORT_REASON_LABELS[report.reason]}</li>
							<li>Від: {report.reporter.fullName}</li>
							<li>{formatDate(report.createdAt)}</li>
							<li>
								<span class={`badge ${report.status === 'open' ? 'badge-error' : ''}`}>
									{REPORT_STATUS_LABELS[report.status]}
								</span>
							</li>
						</ul>

						{#if report.details}<p class="small">{report.details}</p>{/if}

						{#if report.status === 'open' || report.status === 'reviewing'}
							<label class="field">
								Нотатка модератора (необовʼязково)
								<textarea
									rows="2"
									maxlength="1000"
									value={notes[report.id] ?? ''}
									oninput={(event) => (notes[report.id] = event.currentTarget.value)}
								></textarea>
							</label>
							<div class="queue-actions">
								<button class="btn btn-danger btn-sm" type="button" disabled={busyId === report.id} onclick={() => void resolve(report, 'hide_design')}>
									Приховати дизайн
								</button>
								<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === report.id} onclick={() => void resolve(report, 'dismiss')}>
									Відхилити скаргу
								</button>
							</div>
						{:else}
							<p class="small muted">
								{report.resolutionAction === 'design_hidden' ? 'Дизайн приховано.' : 'Дизайн залишено.'}
								{#if report.resolutionNote}{report.resolutionNote}{/if}
								{#if report.resolvedAt}· {formatDate(report.resolvedAt)}{/if}
							</p>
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

<script lang="ts">
	import { api, apiBlob } from '#lib/api';
	import { fileIdFromUrl } from '#lib/catalog-admin';
	import {
		GROUP_BY_LABELS,
		PRINT_JOB_LABELS,
		type GroupBy,
		type PrintJob,
		type PrintJobStatus,
		type PrintQueueGroup,
		type PrintQueueItem,
		type PrintQueueList
	} from '#lib/admin';
	import Pager from '#lib/components/Pager.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { errorText, queryString } from '#lib/staff';
	import { uploadFile } from '#lib/upload';
	import { onMount } from 'svelte';

	interface PrintFile {
		id: string;
		kind: 'direct' | 'mirrored';
		status: 'pending' | 'ready' | 'failed';
		personalizedName?: string | null;
		personalizationIndex: number;
		fileUrl?: string | null;
		error?: string | null;
	}

	let view = $state<'queue' | 'groups'>('queue');
	let fabricType = $state('');
	let color = $state('');
	let size = $state('');
	let jobStatus = $state('');
	let groupBy = $state<GroupBy>('fabric');
	let page = $state(1);

	let list = $state<PrintQueueList | null>(null);
	let groups = $state<PrintQueueGroup[] | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	// Розгорнута позиція й її файли друку.
	let openItem = $state<string | null>(null);
	let files = $state<PrintFile[]>([]);
	let filesLoading = $state(false);
	let addKind = $state<'direct' | 'mirrored'>('direct');
	let addName = $state('');
	let addIndex = $state(0);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			if (view === 'queue') {
				list = await api<PrintQueueList>(
					`/admin/print-queue${queryString({ fabricType, color, size, printJobStatus: jobStatus, page, limit: 20 })}`
				);
			} else {
				groups = (await api<{ groups: PrintQueueGroup[] }>(`/admin/print-queue/groups${queryString({ groupBy })}`)).groups;
			}
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити чергу друку');
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function setView(next: 'queue' | 'groups'): void {
		view = next;
		notice = null;
		void load();
	}

	function apply(event: SubmitEvent): void {
		event.preventDefault();
		page = 1;
		void load();
	}

	/** Задача друку для замовлення: якщо вона впала, повторюємо, інакше ставимо нову. */
	async function enqueue(item: PrintQueueItem): Promise<void> {
		busyId = item.orderItemId;
		error = null;
		notice = null;
		try {
			if (item.printJobStatus === 'failed') {
				const jobs = await api<{ items: PrintJob[] }>(`/admin/orders/${item.orderId}/print-jobs`);
				const failed = [...jobs.items].reverse().find((job) => job.status === 'failed');
				if (!failed) throw new Error('no failed job');
				await api<PrintJob>(`/admin/print-jobs/${failed.id}/retry`, { method: 'POST' });
				notice = `${item.orderNumber}: генерацію повторено`;
			} else {
				await api<PrintJob>(`/admin/orders/${item.orderId}/print-jobs`, { method: 'POST' });
				notice = `${item.orderNumber}: файли друку згенеровано`;
			}
			await load();
			if (openItem === item.orderItemId) await loadFiles(item.orderItemId);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося запустити друк');
		} finally {
			busyId = null;
		}
	}

	async function loadFiles(orderItemId: string): Promise<void> {
		filesLoading = true;
		try {
			files = (await api<{ items: PrintFile[] }>(`/admin/order-items/${orderItemId}/print-files`)).items;
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити файли друку');
			files = [];
		} finally {
			filesLoading = false;
		}
	}

	async function toggleFiles(item: PrintQueueItem): Promise<void> {
		if (openItem === item.orderItemId) {
			openItem = null;
			return;
		}
		openItem = item.orderItemId;
		files = [];
		await loadFiles(item.orderItemId);
	}

	async function addFile(item: PrintQueueItem, event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		busyId = item.orderItemId;
		error = null;
		notice = null;
		try {
			const uploaded = await uploadFile(file, 'print_file');
			await api<PrintFile>(`/admin/order-items/${item.orderItemId}/print-files`, {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({
					fileId: uploaded.id,
					kind: addKind,
					personalizedName: addName.trim() || null,
					personalizationIndex: Number.isInteger(addIndex) && addIndex >= 0 ? addIndex : 0
				})
			});
			notice = `${item.orderNumber}: файл додано`;
			addName = '';
			addIndex = 0;
			await Promise.all([load(), loadFiles(item.orderItemId)]);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося додати файл');
		} finally {
			busyId = null;
		}
	}

	async function openFile(item: PrintQueueItem, file: PrintFile): Promise<void> {
		busyId = item.orderItemId;
		error = null;
		try {
			const fileId = fileIdFromUrl(file.fileUrl);
			if (!fileId) throw new Error('Немає файлу для завантаження');
			const blob = await apiBlob(`/files/${fileId}`);
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `${item.orderNumber}-${file.kind}-${file.personalizationIndex + 1}`;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося відкрити файл друку');
		} finally {
			busyId = null;
		}
	}

	function statusClass(status: PrintJobStatus | undefined): string {
		if (status === 'failed') return 'badge-error';
		if (status === 'ready') return 'badge-success';
		return '';
	}
</script>

<StaffPage area="admin" title="Друк" lead="Черга позицій для друкарні: групування за тканиною, кольором і розміром, файли друку.">
	<div class="tabs" role="tablist" aria-label="Вигляд черги">
		<button class="chip" class:is-active={view === 'queue'} type="button" role="tab" aria-selected={view === 'queue'} onclick={() => setView('queue')}>
			Позиції
		</button>
		<button class="chip" class:is-active={view === 'groups'} type="button" role="tab" aria-selected={view === 'groups'} onclick={() => setView('groups')}>
			Групи
		</button>
	</div>

	{#if view === 'queue'}
		<form class="filters-row" onsubmit={apply}>
			<label class="field">
				Тканина
				<input bind:value={fabricType} placeholder="напр. cotton" />
			</label>
			<label class="field">
				Колір
				<input bind:value={color} placeholder="напр. Чорний" />
			</label>
			<label class="field">
				Розмір
				<input bind:value={size} placeholder="напр. M" />
			</label>
			<label class="field">
				Статус друку
				<select bind:value={jobStatus}>
					<option value="">Усі</option>
					{#each Object.entries(PRINT_JOB_LABELS) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<button class="btn" type="submit">Застосувати</button>
		</form>
	{:else}
		<form
			class="filters-row"
			onsubmit={(event) => {
				event.preventDefault();
				void load();
			}}
		>
			<label class="field">
				Групувати за
				<select bind:value={groupBy} onchange={() => void load()}>
					{#each Object.entries(GROUP_BY_LABELS) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
		</form>
	{/if}

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading && !list && !groups}
		<p class="muted">Завантажуємо…</p>
	{:else if view === 'groups'}
		{#if !groups || groups.length === 0}
			<div class="empty-state"><p>Черга друку порожня.</p></div>
		{:else}
			<div class="stat-grid">
				{#each groups as group (group.key)}
					<div class="stat">
						<span class="stat-label">{group.label}</span>
						<span class="stat-value">{group.count}</span>
						<span class="muted small">позицій у друк</span>
					</div>
				{/each}
			</div>
		{/if}
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>У черзі друку немає позицій.</p></div>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Замовлення</th>
						<th>Позиція</th>
						<th>Параметри</th>
						<th>К-сть</th>
						<th>Друк</th>
						<th>Файли</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each list.items as item (item.orderItemId)}
						<tr>
							<td><a href={`/admin/orders/${item.orderId}`}>{item.orderNumber}</a></td>
							<td>
								{item.productName}
								<div class="muted small">{item.designTitle ?? 'Без дизайну'}</div>
							</td>
							<td class="wrap">{item.fabricType ?? '—'} · {item.colorName ?? '—'} · {item.size ?? '—'}</td>
							<td>{item.quantity}</td>
							<td>
								<span class={`badge ${statusClass(item.printJobStatus)}`}>
									{item.printJobStatus ? PRINT_JOB_LABELS[item.printJobStatus] : 'Не запущено'}
								</span>
							</td>
							<td>{item.readyFiles}/{item.totalFiles}</td>
							<td class="row-actions">
								<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === item.orderItemId} onclick={() => void enqueue(item)}>
									{item.printJobStatus === 'failed' ? 'Повторити' : item.printJobStatus === 'ready' ? 'Перегенерувати' : 'У друк'}
								</button>
								<button class="btn btn-ghost btn-sm" type="button" aria-expanded={openItem === item.orderItemId} onclick={() => void toggleFiles(item)}>
									Файли
								</button>
							</td>
						</tr>
						{#if openItem === item.orderItemId}
							<tr>
								<td colspan="7" class="print-files">
									{#if filesLoading}
										<p class="muted small">Завантажуємо…</p>
									{:else if files.length === 0}
										<p class="muted small">Файлів друку ще немає.</p>
									{:else}
										<ul class="plain-list">
											{#each files as file (file.id)}
												<li>
													<span class="badge">{file.kind === 'direct' ? 'Прямий' : 'Дзеркальний'}</span>
													<span class={`badge ${file.status === 'ready' ? 'badge-success' : file.status === 'failed' ? 'badge-error' : ''}`}>
														{file.status === 'ready' ? 'Готово' : file.status === 'failed' ? 'Помилка' : 'Очікує'}
													</span>
													{#if file.personalizedName}<span>«{file.personalizedName}» #{file.personalizationIndex + 1}</span>{/if}
													{#if file.fileUrl}
														<button class="btn btn-ghost btn-sm" type="button" disabled={busyId === item.orderItemId} onclick={() => void openFile(item, file)}>
															Відкрити
														</button>
													{/if}
													{#if file.error}<span class="error small">{file.error}</span>{/if}
												</li>
											{/each}
										</ul>
									{/if}

									<div class="filters-row print-add">
										<label class="field">
											Додати файл (PNG/PDF)
											<select bind:value={addKind}>
												<option value="direct">Прямий</option>
												<option value="mirrored">Дзеркальний</option>
											</select>
										</label>
										<label class="field">
											Імʼя в тиражі
											<input bind:value={addName} maxlength="200" placeholder="необовʼязково" />
										</label>
										<label class="field">
											Номер
											<input bind:value={addIndex} type="number" min="0" step="1" />
										</label>
										<label class="btn btn-secondary btn-sm file-pick">
											Обрати файл
											<input type="file" accept="image/png,application/pdf" hidden onchange={(event) => void addFile(item, event)} />
										</label>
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
	.print-files {
		white-space: normal;
		background: var(--surface);
	}

	.plain-list {
		display: grid;
		gap: 0.5rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}

	.plain-list li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		align-items: center;
	}

	.print-add {
		margin: 0;
	}

	.file-pick {
		cursor: pointer;
	}
</style>

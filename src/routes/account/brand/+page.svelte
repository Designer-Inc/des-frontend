<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, apiBlob, ApiError } from '#lib/api';
	import { formatDate } from '#lib/orders';
	import { restoreSession, session } from '#lib/session.svelte';
	import { uploadFile } from '#lib/upload';

	interface BrandFile {
		id: string;
		originalName: string;
		mimeType: string;
		sizeBytes: number;
		url: string | null;
		createdAt: string;
	}

	interface FileList {
		items: BrandFile[];
	}

	let ready = $state(false);
	let loading = $state(true);
	let uploading = $state(false);
	let files = $state<BrandFile[]>([]);
	let error = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		try {
			const result = await api<FileList>('/users/me/files?kind=vector&limit=50');
			files = result.items;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити бібліотеку';
		} finally {
			loading = false;
		}
	}

	async function add(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		uploading = true;
		error = null;
		try {
			await uploadFile(file, 'vector');
			await load();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завантажити логотип';
		} finally {
			uploading = false;
		}
	}

	function size(bytes: number): string {
		if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
		return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
	}

	async function download(file: BrandFile): Promise<void> {
		busyId = file.id;
		error = null;
		try {
			const blob = await apiBlob(`/files/${file.id}`);
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = file.originalName;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося відкрити файл';
		} finally {
			busyId = null;
		}
	}

	async function remove(file: BrandFile): Promise<void> {
		if (!confirm(`Видалити «${file.originalName}» з бібліотеки?`)) return;
		busyId = file.id;
		error = null;
		try {
			await api(`/files/${file.id}`, { method: 'DELETE' });
			files = files.filter((item) => item.id !== file.id);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося видалити файл';
		} finally {
			busyId = null;
		}
	}

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/brand')}`, { replaceState: true });
				return;
			}
			ready = true;
			await load();
		})();
	});
</script>

<svelte:head>
	<title>Бібліотека бренду — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Бібліотека бренду</h1>
			<p>Векторні логотипи .AI, .EPS або .PDF до 50 МБ для B2B-замовлень.</p>
		</div>
		<a class="btn btn-ghost btn-sm" href="/account">← Профіль</a>
	</div>

	{#if !ready || loading}
		<p class="muted">Завантаження…</p>
	{:else}
		{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
		<label class="btn btn-secondary">
			{uploading ? 'Завантажуємо…' : 'Додати логотип'}
			<input
				type="file"
				accept=".ai,.eps,.pdf,application/pdf,application/postscript"
				hidden
				disabled={uploading}
				onchange={(event) => void add(event)}
			/>
		</label>

		{#if files.length === 0}
			<div class="empty-state" style="margin-top: 1rem">
				<p>Файлів ще немає. Завантажте векторний логотип, щоб використати його в макеті.</p>
			</div>
		{:else}
			<div class="table-wrap" style="margin-top: 1rem">
				<table>
					<thead><tr><th>Файл</th><th>Тип</th><th>Розмір</th><th>Завантажено</th><th></th></tr></thead>
					<tbody>
						{#each files as file (file.id)}
							<tr>
								<td>{file.originalName}</td>
								<td>{file.mimeType}</td>
								<td>{size(file.sizeBytes)}</td>
								<td>{formatDate(file.createdAt)}</td>
								<td>
									<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === file.id} onclick={() => void download(file)}>
										Завантажити
									</button>
									<button class="btn btn-ghost btn-sm" type="button" disabled={busyId === file.id} onclick={() => void remove(file)}>
										Видалити
									</button>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/if}
</main>

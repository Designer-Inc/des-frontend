<script lang="ts">
	import { api, ApiError } from '#lib/api';
	import { cartKey, type CartItem } from '#lib/cart';
	import { cart } from '#lib/cart.svelte';
	import {
		LIST_ACCEPT,
		MAX_SHOWN_ERRORS,
		textElementsOf,
		type PersonalizationList,
		type PersonalizationValidation,
		type RowError,
		type TextElementOption
	} from '#lib/personalization';
	import { errorText } from '#lib/staff';
	import { uploadFile } from '#lib/upload';

	let { item }: { item: CartItem } = $props();

	let busy = $state(false);
	let error = $state<string | null>(null);
	let rowErrors = $state<RowError[]>([]);
	let elements = $state<TextElementOption[] | null>(null);
	let validation = $state<PersonalizationValidation | null>(null);
	let validating = $state(false);

	const key = $derived(cartKey(item));
	const attached = $derived(item.personalization ?? null);

	async function loadElements(): Promise<void> {
		if (!item.designId || elements) return;
		try {
			const design = await api<{ canvas?: { objects?: unknown } | null }>(`/designs/${item.designId}`);
			elements = textElementsOf(design.canvas);
			// Єдине текстове поле обираємо за користувача.
			const only = elements.length === 1 ? elements[0] : undefined;
			if (only && attached && !attached.textElementId) {
				cart.setPersonalization(key, { ...attached, textElementId: only.id });
			}
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити дизайн');
		}
	}

	$effect(() => {
		if (attached) void loadElements();
	});

	let validateToken = 0;
	$effect(() => {
		const list = attached;
		const designId = item.designId;
		const elementId = list?.textElementId;
		validation = null;
		if (!list || !designId || !elementId) return;
		const token = ++validateToken;
		validating = true;
		void api<PersonalizationValidation>(`/personalization/lists/${list.listId}/validate`, {
			method: 'POST',
			body: JSON.stringify({ designId, textElementId: elementId })
		})
			.then((result) => {
				if (token === validateToken) validation = result;
			})
			.catch((cause) => {
				if (token === validateToken) error = errorText(cause, 'Не вдалося перевірити імена');
			})
			.finally(() => {
				if (token === validateToken) validating = false;
			});
	});

	async function pick(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;

		busy = true;
		error = null;
		rowErrors = [];
		try {
			const uploaded = await uploadFile(file, 'personalization_list');
			const list = await api<PersonalizationList>('/personalization/lists', {
				method: 'POST',
				body: JSON.stringify({ fileId: uploaded.id })
			});
			if (list.status === 'invalid') {
				// Список із помилками не можна замовити: показуємо рядки й прибираємо його.
				rowErrors = list.errors ?? [];
				error = 'У файлі є помилки. Виправте рядки нижче й завантажте файл знову.';
				void api(`/personalization/lists/${list.id}`, { method: 'DELETE' }).catch(() => undefined);
				return;
			}
			cart.setPersonalization(key, { listId: list.id, fileName: list.fileName, rowCount: list.rowCount });
		} catch (cause) {
			error = errorText(cause, 'Не вдалося обробити файл');
			if (cause instanceof ApiError && cause.details) {
				rowErrors = cause.details.map((detail, index) => ({
					row: Number(/\d+/.exec(detail.field ?? '')?.[0] ?? index + 1),
					message: detail.message
				}));
			}
		} finally {
			busy = false;
		}
	}

	async function remove(): Promise<void> {
		if (!attached) return;
		busy = true;
		error = null;
		const listId = attached.listId;
		cart.setPersonalization(key, null);
		validation = null;
		// Список, який уже є в замовленні, сервер не видалить (409), нам це не заважає.
		await api(`/personalization/lists/${listId}`, { method: 'DELETE' }).catch(() => undefined);
		busy = false;
	}

	function chooseElement(event: Event): void {
		if (!attached) return;
		const value = (event.currentTarget as HTMLSelectElement).value;
		cart.setPersonalization(key, { ...attached, textElementId: value || null });
	}
</script>

{#if item.designId}
	<details class="personalization" open={Boolean(attached) || rowErrors.length > 0}>
		<summary>
			Персоналізація списком імен
			{#if attached}<span class="badge badge-success">{attached.rowCount} імен</span>{/if}
		</summary>

		<div class="body">
			{#if !attached}
				<p class="small muted">
					Завантажте CSV або XLSX: імена беруться з першої колонки, по одному в рядку (до 500). Кількість товару стане
					рівною кількості імен.
				</p>
				<label class="btn btn-secondary btn-sm file-pick">
					{busy ? 'Обробляємо…' : 'Обрати файл'}
					<input type="file" accept={LIST_ACCEPT} onchange={pick} disabled={busy} hidden />
				</label>
			{:else}
				<p class="small" style="margin: 0">
					Файл <strong>{attached.fileName}</strong>: {attached.rowCount} імен.
					<button class="btn btn-ghost btn-sm" type="button" onclick={() => void remove()} disabled={busy}>Прибрати</button>
				</p>

				{#if elements === null}
					<p class="small muted">Завантажуємо текстові поля дизайну…</p>
				{:else if elements.length === 0}
					<p class="small error">
						У дизайні немає текстового поля, яке можна підставити. Додайте текст у конструкторі й збережіть дизайн знову.
					</p>
				{:else}
					<label class="field">
						Текстове поле для імен
						<select value={attached.textElementId ?? ''} onchange={chooseElement}>
							<option value="">Оберіть…</option>
							{#each elements as element (element.id)}
								<option value={element.id}>{element.label}</option>
							{/each}
						</select>
					</label>
				{/if}

				{#if validating}
					<p class="small muted">Перевіряємо, чи вміщуються імена…</p>
				{:else if validation}
					{#if validation.fits}
						<p class="small ok-text">Усі імена вміщуються (найдовше: «{validation.longestName}»).</p>
					{:else}
						<p class="small error">
							{validation.message ??
								`Не вміщуються ${validation.overflowNames?.length ?? 0} імен. Рекомендований розмір: ${validation.recommendedFontSizePt} pt`}
						</p>
						{#if validation.overflowNames?.length}
							<p class="small muted" style="margin: 0">
								Наприклад: {validation.overflowNames.slice(0, 5).join(', ')}{validation.overflowNames.length > 5 ? '…' : ''}
							</p>
						{/if}
					{/if}
				{/if}
			{/if}

			{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
			{#if rowErrors.length > 0}
				<ul class="row-errors small">
					{#each rowErrors.slice(0, MAX_SHOWN_ERRORS) as rowError (rowError.row + rowError.message)}
						<li>Рядок {rowError.row}: {rowError.message}</li>
					{/each}
					{#if rowErrors.length > MAX_SHOWN_ERRORS}
						<li class="muted">…і ще {rowErrors.length - MAX_SHOWN_ERRORS}</li>
					{/if}
				</ul>
			{/if}
		</div>
	</details>
{/if}

<style>
	.personalization {
		border-top: 1px solid var(--divider);
		padding-top: 0.75rem;
	}

	summary {
		cursor: pointer;
		font-weight: 600;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.body {
		display: grid;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}

	.file-pick {
		cursor: pointer;
		justify-self: start;
	}

	.row-errors {
		margin: 0;
		padding-left: 1.1rem;
		color: var(--error);
	}
</style>

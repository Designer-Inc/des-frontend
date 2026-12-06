<script lang="ts">
	import { api } from '#lib/api';
	import {
		PRODUCTION_LABELS,
		draftToInput,
		emptyPrintArea,
		emptyTier,
		emptyVariant,
		type DraftIssue,
		type ProductAggregateInput,
		type ProductDraft,
		type ProductionMethod
	} from '#lib/catalog-admin';
	import { errorText } from '#lib/staff';
	import { uploadFile } from '#lib/upload';
	import { onMount } from 'svelte';

	/**
	 * Форма товару з варіантами, зонами друку, знижками й фото (FR-40).
	 * Сама нічого не зберігає: перевіряє чернетку й віддає готовий запит у `onsave`.
	 */
	let {
		draft = $bindable(),
		saving = false,
		serverIssues = [],
		submitLabel,
		onsave
	}: {
		draft: ProductDraft;
		saving?: boolean;
		serverIssues?: DraftIssue[];
		submitLabel: string;
		onsave: (input: ProductAggregateInput) => void;
	} = $props();

	interface CategoryOption {
		id: string;
		name: string;
		isActive: boolean;
	}

	let categories = $state<CategoryOption[]>([]);
	let localIssues = $state<DraftIssue[]>([]);
	let uploadError = $state<string | null>(null);
	let uploading = $state(false);

	const issues = $derived([...localIssues, ...serverIssues]);

	function issue(field: string): string | undefined {
		return issues.find((item) => item.field === field)?.message;
	}

	onMount(() => {
		void api<{ items: CategoryOption[] }>('/admin/categories')
			.then((result) => (categories = result.items))
			.catch(() => (categories = []));
	});

	function submit(event: SubmitEvent): void {
		event.preventDefault();
		const result = draftToInput(draft);
		if (!result.ok) {
			localIssues = result.issues;
			queueMicrotask(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
			return;
		}
		localIssues = [];
		onsave(result.input);
	}

	async function addImages(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		if (files.length === 0) return;
		uploading = true;
		uploadError = null;
		try {
			for (const file of files) {
				const uploaded = await uploadFile(file, 'product_image');
				draft.images.push({ id: null, fileId: uploaded.id, url: uploaded.url ?? '', alt: '' });
			}
		} catch (cause) {
			uploadError = errorText(cause, 'Не вдалося завантажити зображення');
		} finally {
			uploading = false;
		}
	}

	function move(index: number, by: number): void {
		const target = index + by;
		if (target < 0 || target >= draft.images.length) return;
		const [item] = draft.images.splice(index, 1);
		draft.images.splice(target, 0, item!);
	}
</script>

<form class="product-form" onsubmit={submit} novalidate>
	{#if issues.length > 0}
		<div class="notice notice-error" role="alert">
			<strong>Перевірте форму:</strong>
			<ul class="issue-list">
				{#each issues as item, index (index)}
					<li>{item.message}</li>
				{/each}
			</ul>
		</div>
	{/if}

	<fieldset class="card">
		<legend>Основне</legend>
		<div class="form-grid">
			<label class="field span-2">
				Назва
				<input bind:value={draft.name} maxlength="140" aria-invalid={issue('name') ? 'true' : undefined} />
			</label>
			<label class="field">
				Категорія
				<select bind:value={draft.categoryId} aria-invalid={issue('categoryId') ? 'true' : undefined}>
					<option value="">Оберіть…</option>
					{#each categories as category (category.id)}
						<option value={category.id}>{category.name}{category.isActive ? '' : ' (неактивна)'}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				Ціна, ₴
				<input bind:value={draft.price} inputmode="decimal" placeholder="549.90" aria-invalid={issue('price') ? 'true' : undefined} />
			</label>
			<label class="field">
				Технологія друку
				<select bind:value={draft.productionMethod}>
					{#each Object.entries(PRODUCTION_LABELS) as [value, label] (value)}
						<option value={value as ProductionMethod}>{label}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				Тканина
				<input bind:value={draft.fabricType} maxlength="100" placeholder="cotton" />
			</label>
			<label class="field span-2">
				Slug (необовʼязково, формується з назви)
				<input bind:value={draft.slug} maxlength="80" placeholder="classic-t-shirt" aria-invalid={issue('slug') ? 'true' : undefined} />
			</label>
			<label class="field span-2">
				Опис
				<textarea bind:value={draft.description} rows="3" maxlength="5000"></textarea>
			</label>
			<label class="checkbox">
				<input type="checkbox" bind:checked={draft.isActive} />
				<span>Показувати в каталозі</span>
			</label>
			<label class="checkbox">
				<input type="checkbox" bind:checked={draft.isCustomizable} />
				<span>Можна оформити власним дизайном</span>
			</label>
		</div>
	</fieldset>

	<fieldset class="card">
		<legend>Фото ({draft.images.length}/20)</legend>
		{#if draft.images.length > 0}
			<ul class="image-grid">
				{#each draft.images as image, index (image.fileId)}
					<li>
						<img src={image.url} alt={image.alt || `Фото ${index + 1}`} />
						<input bind:value={image.alt} placeholder="Опис фото" aria-label={`Опис фото ${index + 1}`} />
						<div class="row-actions">
							<button class="btn btn-ghost btn-sm" type="button" disabled={index === 0} onclick={() => move(index, -1)} aria-label="Лівіше">←</button>
							<button class="btn btn-ghost btn-sm" type="button" disabled={index === draft.images.length - 1} onclick={() => move(index, 1)} aria-label="Правіше">→</button>
							<button class="btn btn-ghost btn-sm" type="button" onclick={() => draft.images.splice(index, 1)}>Прибрати</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<label class="btn btn-secondary btn-sm file-pick">
			{uploading ? 'Завантажуємо…' : 'Додати фото'}
			<input type="file" accept="image/png,image/jpeg" multiple hidden disabled={uploading || draft.images.length >= 20} onchange={(event) => void addImages(event)} />
		</label>
		{#if uploadError}<p class="error small">{uploadError}</p>{/if}
	</fieldset>

	<fieldset class="card">
		<legend>Варіанти ({draft.variants.length})</legend>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>SKU</th>
						<th>Колір</th>
						<th>HEX</th>
						<th>Розмір</th>
						<th>± ціна, ₴</th>
						<th>Залишок</th>
						<th>Активний</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each draft.variants as variant, index (index)}
						<tr>
							<td><input class="cell" bind:value={variant.sku} aria-label="SKU" aria-invalid={issue(`variants.${index}.sku`) ? 'true' : undefined} /></td>
							<td><input class="cell" bind:value={variant.colorName} aria-label="Колір" aria-invalid={issue(`variants.${index}.colorName`) ? 'true' : undefined} /></td>
							<td class="hex-cell">
								<input type="color" bind:value={variant.colorHex} aria-label="Колір (палітра)" />
								<input class="cell cell-sm" bind:value={variant.colorHex} aria-label="HEX" aria-invalid={issue(`variants.${index}.colorHex`) ? 'true' : undefined} />
							</td>
							<td><input class="cell cell-sm" bind:value={variant.size} aria-label="Розмір" aria-invalid={issue(`variants.${index}.size`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={variant.priceDelta} inputmode="decimal" aria-label="Різниця ціни" aria-invalid={issue(`variants.${index}.priceDelta`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={variant.stock} inputmode="numeric" aria-label="Залишок" aria-invalid={issue(`variants.${index}.stock`) ? 'true' : undefined} /></td>
							<td><input type="checkbox" bind:checked={variant.isActive} aria-label="Активний" /></td>
							<td>
								<button class="btn btn-ghost btn-sm" type="button" disabled={draft.variants.length === 1} onclick={() => draft.variants.splice(index, 1)}>Видалити</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<button class="btn btn-secondary btn-sm" type="button" onclick={() => draft.variants.push(emptyVariant())}>+ Варіант</button>
	</fieldset>

	<fieldset class="card">
		<legend>Зони друку ({draft.printAreas.length})</legend>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Назва</th>
						<th>Ширина, мм</th>
						<th>Висота, мм</th>
						<th>Зсув X</th>
						<th>Зсув Y</th>
						<th>px/мм</th>
						<th>Мін. DPI</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each draft.printAreas as area, index (index)}
						<tr>
							<td><input class="cell" bind:value={area.name} aria-label="Назва зони" aria-invalid={issue(`printAreas.${index}.name`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.widthMm} inputmode="decimal" aria-label="Ширина" aria-invalid={issue(`printAreas.${index}.widthMm`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.heightMm} inputmode="decimal" aria-label="Висота" aria-invalid={issue(`printAreas.${index}.heightMm`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.offsetXMm} inputmode="decimal" aria-label="Зсув X" aria-invalid={issue(`printAreas.${index}.offsetXMm`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.offsetYMm} inputmode="decimal" aria-label="Зсув Y" aria-invalid={issue(`printAreas.${index}.offsetYMm`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.mockupPxPerMm} inputmode="decimal" aria-label="Пікселів на мм" aria-invalid={issue(`printAreas.${index}.mockupPxPerMm`) ? 'true' : undefined} /></td>
							<td><input class="cell cell-sm" bind:value={area.minDpi} inputmode="numeric" aria-label="Мінімальний DPI" aria-invalid={issue(`printAreas.${index}.minDpi`) ? 'true' : undefined} /></td>
							<td>
								<button class="btn btn-ghost btn-sm" type="button" disabled={draft.printAreas.length === 1} onclick={() => draft.printAreas.splice(index, 1)}>Видалити</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<button class="btn btn-secondary btn-sm" type="button" onclick={() => draft.printAreas.push(emptyPrintArea())}>+ Зона друку</button>
	</fieldset>

	<fieldset class="card">
		<legend>Знижки за кількість ({draft.discountTiers.length})</legend>
		{#if draft.discountTiers.length > 0}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th>Від, шт.</th>
							<th>Знижка, %</th>
							<th>Активна</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each draft.discountTiers as tier, index (index)}
							<tr>
								<td><input class="cell cell-sm" bind:value={tier.minQuantity} inputmode="numeric" aria-label="Від кількості" aria-invalid={issue(`discountTiers.${index}.minQuantity`) ? 'true' : undefined} /></td>
								<td><input class="cell cell-sm" bind:value={tier.discountPercent} inputmode="decimal" aria-label="Знижка" aria-invalid={issue(`discountTiers.${index}.discountPercent`) ? 'true' : undefined} /></td>
								<td><input type="checkbox" bind:checked={tier.isActive} aria-label="Активна" /></td>
								<td><button class="btn btn-ghost btn-sm" type="button" onclick={() => draft.discountTiers.splice(index, 1)}>Видалити</button></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="muted small">Знижок для цього товару немає: діє загальна шкала (10 / 50 / 100 шт.).</p>
		{/if}
		<button class="btn btn-secondary btn-sm" type="button" onclick={() => draft.discountTiers.push(emptyTier())}>+ Щабель</button>
	</fieldset>

	<div class="form-actions">
		<button class="btn" type="submit" disabled={saving || uploading}>{saving ? 'Зберігаємо…' : submitLabel}</button>
		<a class="btn btn-ghost" href="/admin/catalog">Скасувати</a>
	</div>
</form>

<style>
	.product-form {
		display: grid;
		gap: 1.25rem;
	}

	fieldset {
		margin: 0;
		min-width: 0;
		display: grid;
		gap: 1rem;
	}

	legend {
		padding: 0 0.5rem;
		font-weight: 700;
	}

	.issue-list {
		margin: 0.4rem 0 0;
		padding-left: 1.2rem;
	}

	.cell {
		width: 100%;
		min-width: 6rem;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--divider);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--text);
	}

	.cell-sm {
		min-width: 4.5rem;
	}

	.cell[aria-invalid='true'],
	:global(.field) input[aria-invalid='true'],
	:global(.field) select[aria-invalid='true'] {
		border-color: var(--error);
	}

	.hex-cell {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}

	.hex-cell input[type='color'] {
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 0;
		background: none;
	}

	.image-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.image-grid li {
		display: grid;
		gap: 0.4rem;
	}

	.image-grid img {
		aspect-ratio: 1;
		object-fit: cover;
		width: 100%;
		border-radius: var(--radius-sm);
		background: var(--surface);
	}

	.row-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.file-pick {
		cursor: pointer;
		width: fit-content;
	}
</style>

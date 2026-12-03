<script lang="ts">
	import type { PageData } from "./$types";
	import {
		checkFileMeta,
		checkImageSize,
		checkSvg,
		dpiLevel,
		effectiveDpi,
		svgPixelSize,
		type ArtworkIssue
	} from "#lib/upload/rules";

	let { data }: { data: PageData } = $props();

	let areaId = $state("");
	let issues = $state<ArtworkIssue[]>([]);
	let imageWidthPx = $state<number | null>(null);
	let imageSize = $state<{ width: number; height: number } | null>(null);
	let fileName = $state<string | null>(null);
	let previewUrl = $state<string | null>(null);

	const area = $derived(
		data.product.printAreas.find((item) => item.id === areaId) ??
			data.product.printAreas[0] ??
			null
	);
	const dpi = $derived(
		imageWidthPx !== null && area ? effectiveDpi(imageWidthPx, area.widthMm) : null
	);
	const level = $derived(dpi !== null ? dpiLevel(dpi) : null);

	function resetPreview(): void {
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
		}
		previewUrl = null;
	}

	function showPreview(file: File): void {
		resetPreview();
		// shortcut: показуємо локальний макет, поки POST /uploads не реалізований (IXMD-131)
		previewUrl = URL.createObjectURL(file);
	}

	async function readSize(file: File): Promise<{ width: number; height: number } | null> {
		if (file.type === "image/svg+xml") {
			return svgPixelSize(await file.text());
		}

		const bitmap = await createImageBitmap(file);
		const size = { width: bitmap.width, height: bitmap.height };
		bitmap.close();
		return size;
	}

	async function handleFile(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) {
			return;
		}

		const nextIssues = checkFileMeta(file);
		let size: { width: number; height: number } | null = null;

		if (nextIssues.length === 0) {
			if (file.type === "image/svg+xml") {
				nextIssues.push(...checkSvg(await file.text()));
			}

			size = await readSize(file);
			if (!size) {
				nextIssues.push({ code: "IMAGE_TOO_SMALL", message: "Не вдалося визначити розміри файлу" });
			} else {
				nextIssues.push(...checkImageSize(size.width, size.height));
			}
		}

		issues = nextIssues;
		imageSize = size;
		imageWidthPx = size?.width ?? null;
		fileName = file.name;
		showPreview(file);
	}

	function formatDpi(value: number): string {
		return `${Math.round(value)} DPI`;
	}
</script>

<svelte:head>
	<title>Перевірка макета — {data.product.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<header>
		<p class="eyebrow">Перевірка макета</p>
		<h1>{data.product.name}</h1>
		<p class="intro">
			Завантажте зображення та перевірте формат, розмір і друкарську роздільність перед друком.
		</p>
	</header>

	{#if data.product.printAreas.length === 0}
		<div class="state" role="alert">
			<p>Для цього товару не задано зону друку, тому перевірити DPI неможливо.</p>
		</div>
	{:else}
		<div class="panel">
			{#if data.product.printAreas.length > 1}
				<label>
					Зона друку
					<select
						value={area?.id}
						onchange={(event) => (areaId = (event.currentTarget as HTMLSelectElement).value)}
					>
						{#each data.product.printAreas as printArea (printArea.id)}
							<option value={printArea.id}>
								{printArea.name} — {printArea.widthMm}×{printArea.heightMm} мм
							</option>
						{/each}
					</select>
				</label>
			{/if}

			<label>
				Файл макета
				<input
					type="file"
					accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
					onchange={handleFile}
				/>
				<small>PNG, JPEG або SVG, до 10 МБ, мінімум 1000×1000 px.</small>
			</label>

			{#if issues.length > 0}
				<ul class="issues" role="alert">
					{#each issues as issue (issue.code)}
						<li>{issue.message}</li>
					{/each}
				</ul>
			{/if}

			<div class="summary" aria-live="polite">
				{#if dpi !== null && level !== null}
					{#if level === "too_low"}
						<p class="badge bad">Кошик заблоковано: {formatDpi(dpi)}</p>
						<p class="hint">Потрібно щонайменше 72 DPI. Зменште фізичний розмір або завантажте більше зображення.</p>
					{:else if level === "warning"}
						<p class="badge warn">Попередження: {formatDpi(dpi)}</p>
						<p class="hint">Друк можливий після підтвердження. Для якісного результату радимо від 150 DPI.</p>
					{:else}
						<p class="badge good">Роздільність достатня: {formatDpi(dpi)}</p>
					{/if}
				{:else if fileName}
					<p class="hint">Не вдалося обчислити DPI для цього файлу.</p>
				{/if}
			</div>
		</div>

		{#if previewUrl}
			<figure class="preview">
				<img src={previewUrl} alt="Попередній перегляд завантаженого макета" />
				<figcaption>
					{fileName}
					{#if imageSize}
						· {imageSize.width}×{imageSize.height} px
					{/if}
					{#if area}
						· зона {area.widthMm}×{area.heightMm} мм
					{/if}
				</figcaption>
			</figure>
		{/if}
	{/if}
</main>

<style>
	.page {
		max-width: 60rem;
		margin: 0 auto;
		padding: 2rem 1.5rem 4rem;
	}

	.eyebrow {
		margin: 0 0 0.25rem;
		color: #777777;
		font-size: 0.875rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	h1 {
		margin: 0 0 0.5rem;
		font-size: 2rem;
	}

	.intro {
		margin: 0 0 2rem;
		color: #555555;
		max-width: 42rem;
	}

	.panel {
		display: grid;
		gap: 1.25rem;
		max-width: 30rem;
	}

	label {
		display: grid;
		gap: 0.375rem;
		font-weight: 600;
	}

	input[type="file"],
	select {
		padding: 0.5rem;
		border: 1px solid #b4b4b4;
		background: #ffffff;
		font: inherit;
		font-weight: 400;
	}

	small {
		font-weight: 400;
		color: #666666;
	}

	.issues {
		margin: 0;
		padding: 0.75rem 0.75rem 0.75rem 1.75rem;
		border-left: 3px solid #b3261e;
		background: #fdf1f0;
		color: #7a1c16;
	}

	.summary {
		display: grid;
		gap: 0.25rem;
	}

	.badge {
		margin: 0;
		font-weight: 600;
	}

	.bad {
		color: #b3261e;
	}

	.warn {
		color: #8a5a00;
	}

	.good {
		color: #1d6b32;
	}

	.hint {
		margin: 0;
		color: #555555;
	}

	.state {
		padding: 2rem 1.5rem;
		border: 1px dashed #d4d4d4;
	}

	.preview {
		margin: 2.5rem 0 0;
		max-width: 30rem;
	}

	.preview img {
		display: block;
		width: 100%;
		height: auto;
		border: 1px solid #e4e4e4;
		background: #f7f7f7;
	}

	figcaption {
		margin-top: 0.5rem;
		color: #666666;
		font-size: 0.875rem;
	}
</style>

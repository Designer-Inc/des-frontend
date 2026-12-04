<script lang="ts">
	import { onMount } from 'svelte';
	import type { Canvas, FabricImage, FabricObject } from 'fabric';
	import { ARTWORK_ACCEPT, ARTWORK_ERRORS, checkArtwork } from '#lib/editor/artwork';
	import { clampShift, isInside, pxToMm } from '#lib/editor/bounds';
	import {
		MIN_DPI,
		MIN_IMAGE_SIDE_PX,
		dpiLevel,
		effectiveDpi,
		isTooSmall,
		unsafeSvgReason,
		type DpiLevel
	} from '#lib/editor/print-quality';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const area = $derived(data.printArea);

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let stageEl: HTMLDivElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();

	let fabric: typeof import('fabric') | undefined;
	let canvas: Canvas | undefined;
	const objectUrls = new Set<string>();

	let ready = $state(false);
	let busy = $state(false);
	let message = $state('');
	let hasSelection = $state(false);
	let selectionMm = $state<{ width: number; height: number } | null>(null);

	const OUT_OF_AREA = 'Об’єкт не може виходити за межі зони друку';

	let quality = $state<{ dpi: number; level: DpiLevel } | null>(null);

	function measureSelected(): { dpi: number; level: DpiLevel } | null {
		if (!canvas || !fabric || !area) return null;

		const object = canvas.getActiveObject();
		if (!(object instanceof fabric.FabricImage) || !object.width) return null;

		// Object width is in canvas px; mockupPxPerMm converts it to printed millimetres.
		const printedWidthMm = (object.width * Math.abs(object.scaleX)) / area.mockupPxPerMm;
		const dpi = effectiveDpi(object.width, printedWidthMm);

		return dpi === null ? null : { dpi, level: dpiLevel(dpi) };
	}

	function updateQuality(): void {
		quality = measureSelected();
	}

	onMount(() => {
		if (!area || !canvasEl) return;
		let disposed = false;
		let observer: ResizeObserver | undefined;

		// ADR-0004: canvas coordinates are mockup pixels of the print area.
		const width = Math.round(area.widthMm * area.mockupPxPerMm);
		const height = Math.round(area.heightMm * area.mockupPxPerMm);

		(async () => {
			fabric = await import('fabric');
			if (disposed || !canvasEl) return;

			canvas = new fabric.Canvas(canvasEl, {
				width,
				height,
				backgroundColor: data.variant?.colorHex ?? '#ffffff',
				preserveObjectStacking: true
			});

			const pxPerMm = area.mockupPxPerMm;
			const updateSelection = () => {
				const active = canvas?.getActiveObject();
				hasSelection = !!active;
				updateQuality();
				if (!active) {
					selectionMm = null;
					return;
				}
				const box = active.getBoundingRect();
				selectionMm = { width: pxToMm(box.width, pxPerMm), height: pxToMm(box.height, pxPerMm) };
			};
			canvas.on('selection:created', updateSelection);
			canvas.on('selection:updated', updateSelection);
			canvas.on('selection:cleared', updateSelection);

			// FR-14: keep every object inside the print area.
			type Pose = Pick<FabricObject, 'left' | 'top' | 'scaleX' | 'scaleY' | 'angle'>;
			const lastValid = new WeakMap<FabricObject, Pose>();
			const remember = (object: FabricObject) =>
				lastValid.set(object, {
					left: object.left,
					top: object.top,
					scaleX: object.scaleX,
					scaleY: object.scaleY,
					angle: object.angle
				});

			canvas.on('object:added', ({ target }) => remember(target));

			// Moving: slide along the edge instead of leaving the area.
			// Fabric does not refresh coords mid-transform, so setCoords() before measuring.
			canvas.on('object:moving', ({ target }) => {
				target.setCoords();
				const { dx, dy } = clampShift(target.getBoundingRect(), width, height);
				if (dx || dy) {
					target.set({ left: target.left + dx, top: target.top + dy });
					target.setCoords();
				}
				remember(target);
			});

			// Scaling or rotating past the edge: keep the last pose that fitted.
			const keepInside = ({ target }: { target: FabricObject }) => {
				target.setCoords();
				if (isInside(target.getBoundingRect(), width, height)) {
					remember(target);
				} else {
					const pose = lastValid.get(target);
					if (pose) target.set(pose);
					target.setCoords();
					message = OUT_OF_AREA;
				}
				updateSelection();
			};
			canvas.on('object:scaling', keepInside);
			canvas.on('object:rotating', keepInside);
			canvas.on('object:modified', updateSelection);

			// Scale the view to the available space; object coordinates stay in canvas px.
			const fit = () => {
				if (!canvas || !stageEl) return;
				const scale = Math.min(1, stageEl.clientWidth / width, (window.innerHeight * 0.75) / height);
				canvas.setDimensions({ width: width * scale, height: height * scale });
				canvas.setZoom(scale);
			};
			observer = new ResizeObserver(fit);
			if (stageEl) observer.observe(stageEl);
			fit();
			ready = true;
		})();

		return () => {
			disposed = true;
			observer?.disconnect();
			canvas?.dispose();
			for (const url of objectUrls) URL.revokeObjectURL(url);
		};
	});

	async function addImage(file: File) {
		if (!fabric || !canvas) return;

		const check = checkArtwork(file);
		if (!check.ok) {
			message = check.error;
			return;
		}

		if (file.type === 'image/svg+xml') {
			const reason = unsafeSvgReason(await file.text());
			if (reason) {
				message = `SVG містить заборонений вміст: ${reason}`;
				return;
			}
		}

		busy = true;
		message = '';
		const url = URL.createObjectURL(file);

		let image: FabricImage;
		try {
			image = await fabric.FabricImage.fromURL(url);
			if (!image.width || !image.height) throw new Error('empty image');
		} catch {
			URL.revokeObjectURL(url);
			message = ARTWORK_ERRORS.decode;
			busy = false;
			return;
		}

		if (file.type !== 'image/svg+xml' && isTooSmall(image.width, image.height)) {
			URL.revokeObjectURL(url);
			message = `Мінімальний розмір зображення ${MIN_IMAGE_SIDE_PX}×${MIN_IMAGE_SIDE_PX} px`;
			busy = false;
			return;
		}

		objectUrls.add(url);

		// Fit into 80% of the print area, keep proportions, centre it.
		const width = canvas.getWidth() / canvas.getZoom();
		const height = canvas.getHeight() / canvas.getZoom();
		const scale = Math.min(1, (width * 0.8) / image.width, (height * 0.8) / image.height);
		image.set({ scaleX: scale, scaleY: scale, left: width / 2, top: height / 2, originX: 'center', originY: 'center' });

		canvas.add(image);
		canvas.setActiveObject(image);
		canvas.requestRenderAll();
		updateQuality();
		message = `Зображення «${file.name}» додано. Перетягуйте його мишею, а за кути змінюйте розмір.`;
		busy = false;
	}

	function onFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (file) void addImage(file);
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		const file = event.dataTransfer?.files?.[0];
		if (file) void addImage(file);
	}

	function removeSelected() {
		if (!canvas) return;
		for (const object of canvas.getActiveObjects()) canvas.remove(object);
		canvas.discardActiveObject();
		canvas.requestRenderAll();
		hasSelection = false;
		quality = null;
	}
</script>

<svelte:head>
	<title>Конструктор — {product.name} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="editor">
	<a class="back" href="/product/{product.id}">← {product.name}</a>
	<h1>Конструктор</h1>
	{#if data.variant}
		<p class="variant">{data.variant.colorName}, {data.variant.size}</p>
	{/if}

	{#if !area}
		<p role="alert">Для цього товару ще не налаштована зона друку.</p>
	{:else}
		<div class="layout">
			<div class="tools">
				<input
					bind:this={fileInput}
					id="artwork"
					type="file"
					accept={ARTWORK_ACCEPT}
					onchange={onFileChange}
					disabled={!ready || busy}
				/>
				<button type="button" onclick={() => fileInput?.click()} disabled={!ready || busy}>
					{busy ? 'Завантаження…' : 'Завантажити зображення'}
				</button>
				<p class="hint">PNG, JPG або SVG, до 10 МБ</p>
				<button type="button" class="secondary" onclick={removeSelected} disabled={!hasSelection}>
					Видалити вибране
				</button>
				<p class="message" role="status" aria-live="polite">{message}</p>
				{#if quality}
					<p class="quality {quality.level}" aria-live="polite">
						{Math.round(quality.dpi)} DPI —
						{#if quality.level === 'too_low'}
							кошик заблоковано, потрібно від {MIN_DPI} DPI
						{:else if quality.level === 'warning'}
							нижче 150 DPI, потрібне підтвердження перед оплатою
						{:else}
							роздільність достатня
						{/if}
					</p>
				{/if}
				<dl class="info">
					<dt>Зона друку</dt>
					<dd>{area.widthMm} × {area.heightMm} мм</dd>
					{#if selectionMm}
						<dt>Вибраний об’єкт</dt>
						<dd>{selectionMm.width} × {selectionMm.height} мм</dd>
					{/if}
				</dl>
			</div>

			<div
				class="stage"
				bind:this={stageEl}
				role="region"
				aria-label="Зона друку {area.widthMm}×{area.heightMm} мм"
				ondragover={(event) => event.preventDefault()}
				ondrop={onDrop}
			>
				<canvas bind:this={canvasEl}></canvas>
				{#if !ready}<p class="loading">Завантаження конструктора…</p>{/if}
			</div>
		</div>
	{/if}
</main>

<style>
	.editor {
		max-width: 72rem;
		margin: 0 auto;
		padding: 2rem 1rem 4rem;
	}

	.back {
		color: var(--muted);
	}

	.variant {
		color: var(--muted);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(14rem, 18rem) 1fr;
		gap: 1.5rem;
		align-items: start;
		margin-top: 1rem;
	}

	@media (max-width: 40rem) {
		.layout {
			grid-template-columns: 1fr;
		}
	}

	.tools {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		background: var(--card);
		border: 1px solid var(--divider);
		border-radius: var(--radius-lg);
		padding: 1.25rem;
	}

	#artwork {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}

	button {
		padding: 0.75rem 1rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--accent-text);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	button.secondary {
		background: transparent;
		border-color: var(--border);
		color: var(--text);
	}

	button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.hint {
		margin: 0;
		color: var(--subtle);
		font-size: 0.875rem;
	}

	.message {
		min-height: 1.5rem;
		color: var(--muted);
	}

	.info {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.35rem 0.75rem;
		margin: 0;
		font-size: 0.875rem;
	}

	.info dt {
		color: var(--subtle);
	}

	.info dd {
		margin: 0;
	}

	.quality {
		margin: 0;
		font-weight: 600;
	}

	.quality.too_low {
		color: var(--error);
	}

	.quality.warning {
		color: #f0d9a6;
	}

	.quality.ok {
		color: var(--success);
	}

	.stage {
		position: relative;
		min-width: 0;
		background: var(--surface);
		border: 1px solid var(--divider);
		border-radius: var(--radius-lg);
		padding: 1rem;
	}

	.stage :global(.canvas-container) {
		outline: 2px dashed var(--divider);
		outline-offset: 2px;
	}

	.loading {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		color: var(--muted);
	}
</style>

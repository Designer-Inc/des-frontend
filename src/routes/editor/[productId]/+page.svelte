<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { cart } from '#lib/cart.svelte';
	import { productArt } from '#lib/product-art';
	import { restoreSession, session } from '#lib/session.svelte';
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

	interface UploadTicket {
		uploadId: string;
		fileId: string;
		uploadUrl: string;
		method: 'PUT';
		headers: Record<string, string>;
	}

	interface UploadedFile {
		id: string;
		url: string | null;
	}

	interface Design {
		id: string;
	}

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const area = $derived(data.printArea);

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let stageEl: HTMLDivElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();

	let fabric: typeof import('fabric') | undefined;
	let canvas: Canvas | undefined;

	let ready = $state(false);
	let busy = $state(false);
	let saving = $state(false);
	let designId = $state<string | null>(null);
	let message = $state('');
	let savedMessage = $state('');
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
			(fabric.FabricObject as unknown as { customProperties: string[] }).customProperties = [
				'fileId'
			];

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
		savedMessage = '';

		try {
			const mimeType =
				file.type ||
				(file.name.toLowerCase().endsWith('.png')
					? 'image/png'
					: file.name.toLowerCase().endsWith('.svg')
						? 'image/svg+xml'
						: 'image/jpeg');
			const ticket = await api<UploadTicket>('/uploads', {
				method: 'POST',
				body: JSON.stringify({
					kind: 'artwork',
					filename: file.name,
					mimeType,
					sizeBytes: file.size
				})
			});
			const upload = await fetch(ticket.uploadUrl, {
				method: ticket.method,
				headers: ticket.headers,
				body: file
			});
			if (!upload.ok) throw new Error('upload failed');
			const uploaded = await api<UploadedFile>(`/uploads/${ticket.uploadId}/complete`, {
				method: 'POST',
				body: JSON.stringify({})
			});
			const url = uploaded.url ?? `/api/files/${uploaded.id}`;

			const image = await fabric.FabricImage.fromURL(url);
			if (!image.width || !image.height) throw new Error('empty image');
			if (file.type !== 'image/svg+xml' && isTooSmall(image.width, image.height)) {
				message = `Мінімальний розмір зображення ${MIN_IMAGE_SIDE_PX}×${MIN_IMAGE_SIDE_PX} px`;
				return;
			}
			(image as unknown as { fileId: string }).fileId = uploaded.id;

			const width = canvas.getWidth() / canvas.getZoom();
			const height = canvas.getHeight() / canvas.getZoom();
			const scale = Math.min(1, (width * 0.8) / image.width, (height * 0.8) / image.height);
			image.set({
				scaleX: scale,
				scaleY: scale,
				left: width / 2,
				top: height / 2,
				originX: 'center',
				originY: 'center'
			});

			canvas.add(image);
			canvas.setActiveObject(image);
			canvas.requestRenderAll();
			updateQuality();
			message = `Зображення «${file.name}» додано. Перетягуйте його мишею, а за кути змінюйте розмір.`;
		} catch (cause) {
			message =
				cause instanceof ApiError
					? cause.message
					: 'Не вдалося завантажити зображення. Спробуйте ще раз';
		} finally {
			busy = false;
		}
	}

	function addText() {
		if (!fabric || !canvas) return;
		const width = canvas.getWidth() / canvas.getZoom();
		const height = canvas.getHeight() / canvas.getZoom();
		const textbox = new fabric.Textbox('Ваш текст', {
			left: width / 2,
			top: height / 2,
			originX: 'center',
			originY: 'center',
			width: width * 0.6,
			fontFamily: 'Inter',
			fontSize: 48,
			fill: '#f2f2f2',
			textAlign: 'center',
			splitByGrapheme: true
		});
		canvas.add(textbox);
		canvas.setActiveObject(textbox);
		canvas.requestRenderAll();
		savedMessage = '';
	}

	function canvasPayload() {
		if (!canvas || !area) return null;
		const json = canvas.toJSON() as { objects?: Array<Record<string, unknown>> };
		const objects = (json.objects ?? []).map((object, index) => ({
			...object,
			zIndex: index
		}));
		return {
			version: 'fabric@6',
			unit: 'px',
			printAreaId: area.id,
			widthMm: area.widthMm,
			heightMm: area.heightMm,
			pxPerMm: area.mockupPxPerMm,
			objects
		};
	}

	async function saveDesign(): Promise<string | null> {
		if (!canvas || !area) return null;
		await restoreSession();
		if (!session.user) {
			savedMessage = 'Увійдіть, щоб зберегти макет';
			return null;
		}
		if (canvas.getObjects().length === 0) {
			savedMessage = 'Додайте хоча б один об’єкт на макет';
			return null;
		}

		saving = true;
		savedMessage = '';
		try {
			const payload = canvasPayload();
			if (!payload) throw new Error('no canvas');
			if (designId) {
				await api(`/designs/${designId}`, {
					method: 'PATCH',
					body: JSON.stringify({ canvas: payload })
				});
			} else {
				const design = await api<Design>('/designs', {
					method: 'POST',
					body: JSON.stringify({
						baseProductId: product.id,
						printAreaId: area.id,
						title: `Макет ${product.name}`,
						canvas: payload
					})
				});
				designId = design.id;
			}
			savedMessage = 'Макет збережено';
			return designId;
		} catch (cause) {
			savedMessage =
				cause instanceof ApiError ? cause.message : 'Не вдалося зберегти макет';
			return null;
		} finally {
			saving = false;
		}
	}

	async function saveAndAdd() {
		const id = await saveDesign();
		if (!id || !data.variant) return;
		cart.add({
			productId: product.id,
			variantId: data.variant.id,
			designId: id,
			quantity: 1,
			productName: product.name,
			variantName: `${data.variant.colorName} / ${data.variant.size}`,
			unitPriceMinor: product.basePriceMinor + data.variant.priceDeltaMinor,
			currency: product.currency,
			imageUrl: data.variant.mockupUrl ?? productArt(product)
		});
		await goto('/cart');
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
				<button type="button" class="secondary" onclick={addText} disabled={!ready || busy}>
					Додати текст
				</button>
				<button type="button" class="secondary" onclick={removeSelected} disabled={!hasSelection}>
					Видалити вибране
				</button>
				<button type="button" class="secondary" onclick={() => void saveDesign()} disabled={!ready || saving}>
					{saving ? 'Зберігаємо…' : 'Зберегти макет'}
				</button>
				<button type="button" onclick={() => void saveAndAdd()} disabled={!ready || saving || !data.variant}>
					Додати в кошик
				</button>
				{#if savedMessage}<p class="message" role="status">{savedMessage}</p>{/if}
				{#if designId}<p class="hint">Чернетка збережена · можна оформити замовлення</p>{/if}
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

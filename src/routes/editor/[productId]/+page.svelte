<script lang="ts">
	import { beforeNavigate, goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import { productPath } from '#lib/catalog';
	import { cart } from '#lib/cart.svelte';
	import DesignPreview from '#lib/components/DesignPreview.svelte';
	import {
		canvasSize,
		hasCalibratedMockup,
		normalizeCanvas,
		printPlacement,
		type DesignCanvas
	} from '#lib/design-preview';
	import { productArt, variantArt } from '#lib/product-art';
	import { colorName, productName, sizeName, variantLabel } from '#lib/i18n-catalog';
	import { restoreSession, session } from '#lib/session.svelte';
	import { tick } from 'svelte';
	import type { Canvas, FabricImage, FabricObject } from 'fabric';
	import { ARTWORK_ACCEPT, checkArtwork, checkDimensions, readRasterSize } from '#lib/editor/artwork';
	import { clampShift, isInside, pxToMm } from '#lib/editor/bounds';
	import {
		DEFAULT_FONT,
		EDITOR_FONTS,
		fontId,
		fontsInCanvas,
		loadFonts,
		supportsItalic,
		type FontId
	} from '#lib/editor/fonts';
	import {
		MIN_DPI,
		MIN_IMAGE_SIDE_PX,
		dpiLevel,
		effectiveDpi,
		isTooSmall,
		unsafeSvgReason,
		worstDpi,
		type DpiLevel
	} from '#lib/editor/print-quality';
	import { saveErrorMessage } from '#lib/editor/save-errors';
	import { editorShortcut, isTypingTarget } from '#lib/editor/shortcuts';
	import {
		AUTOSAVE_INTERVAL_MS,
		clearDraft,
		draftKey,
		readDraft,
		shouldAutosave,
		writeDraft,
		type StoredDraft
	} from '#lib/editor/draft';
	import {
		MAX_FONT_SIZE,
		MIN_FONT_SIZE,
		TEXT_COLORS,
		TEXT_COLOR_NAMES,
		TEXT_MAX_LENGTH,
		clampFontSize,
		clampText,
		contrastText,
		textLength
	} from '#lib/editor/text';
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
		title: string | null;
		status: string;
		canvas: DesignCanvas;
		baseProduct: { id: string } | null;
	}

	let { data }: { data: PageData } = $props();

	const product = $derived(data.product);
	const name = $derived(productName(product));
	const area = $derived(data.printArea);

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let stageEl: HTMLDivElement | undefined = $state();
	let zoneEl: HTMLDivElement | undefined = $state();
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
	const TEXT_SHRUNK = 'Текст зменшено, щоб він вмістився в зону друку';
	const TEXT_TOO_LONG = `Текст може містити до ${TEXT_MAX_LENGTH} символів`;
	// Print area size in canvas px (ADR-0004), set once the canvas exists.
	const areaPx = { width: 0, height: 0 };

	let pxPerMm = $state(0);
	let previewOpen = $state(false);
	let previewEl: HTMLDialogElement | undefined = $state();
	let previewOpener: HTMLElement | null = null;

	// A modal dialog: Escape closes it, focus stays inside and the page behind is inert.
	$effect(() => {
		if (previewEl && !previewEl.open) previewEl.showModal();
	});
	let isEmpty = $state(true);
	let previewCanvas = $state<DesignCanvas | null>(null);
	const art = $derived(
		data.variant ? variantArt(product, data.variant.colorName) : productArt(product)
	);
	let quality = $state<{ dpi: number; level: DpiLevel } | null>(null);
	// Lowest DPI over all images: below 72 the design cannot go to the cart (FR-15).
	let printDpi = $state<{ dpi: number; level: DpiLevel; layer: number } | null>(null);
	const cartBlocked = $derived(printDpi?.level === 'too_low');
	// The mockup is only a visual underlay: canvas coordinates stay in print-area
	// pixels (ADR-0004) and the saved design never includes it.
	let onProduct = $state(true);
	// Below this width the zone on the mockup is too small to grab handles.
	const MIN_MOCKUP_ZONE_PX = 200;
	const calibrated = $derived(hasCalibratedMockup(product.slug));
	const underlay = $derived(onProduct && calibrated);
	const placement = $derived(printPlacement(product.slug));
	let toolsOpen = $state(true);
	let stickyTop = $state(0);
	let fitView: (() => void) | undefined;

	function stageBackground(): string {
		return underlay ? 'transparent' : (data.variant?.colorHex ?? '#ffffff');
	}

	$effect(() => {
		void underlay;
		if (!canvas) return;
		canvas.backgroundColor = stageBackground();
		canvas.requestRenderAll();
		void tick().then(() => fitView?.());
	});
	let history = $state<string[]>([]);
	let historyIndex = $state(-1);
	let restoringHistory = false;
	let dirty = $state(false);
	// Every user change bumps the revision; a save only clears `dirty` when
	// nothing changed while the request was in flight.
	let revision = 0;
	let saveInFlight: Promise<string | null> | null = null;
	let pendingDraft = $state<StoredDraft | null>(null);
	let layers = $state<Array<{ index: number; label: string; selected: boolean }>>([]);
	let selectedKind = $state<'textbox' | null>(null);
	let textFont = $state<FontId>(DEFAULT_FONT);
	let textColor = $state('#111111');
	let textContent = $state('');
	let textSize = $state(48);
	let textAlign = $state<'left' | 'center' | 'right'>('center');
	let textBold = $state(false);
	let textItalic = $state(false);
	let snapshotTimer: ReturnType<typeof setTimeout> | undefined;
	let autosaveTimer: ReturnType<typeof setInterval> | undefined;

	function measureSelected(): { dpi: number; level: DpiLevel } | null {
		if (!canvas || !fabric || !area) return null;

		const object = canvas.getActiveObject();
		if (!(object instanceof fabric.FabricImage) || !object.width) return null;

		// Object width is in canvas px; pxPerMm converts it to printed millimetres.
		const printedWidthMm = (object.width * Math.abs(object.scaleX)) / pxPerMm;
		const dpi = effectiveDpi(object.width, printedWidthMm);

		return dpi === null ? null : { dpi, level: dpiLevel(dpi) };
	}

	function updateQuality(): void {
		quality = measureSelected();
	}

	function refreshLayers(): void {
		if (!canvas || !fabric) return;
		const images: Array<{ widthPx: number; scaleX: number; layer: number }> = [];
		layers = canvas.getObjects().map((object, index) => {
			const text = (object as unknown as { text?: string }).text;
			const isImage = object instanceof fabric!.FabricImage;
			if (isImage && object.width) images.push({ widthPx: object.width, scaleX: object.scaleX, layer: index });
			// Numbered so that save and DPI messages ("шар 2") point at a row.
			const kind = text ? `Текст: ${text.slice(0, 24)}` : isImage ? 'Зображення' : 'Фігура';
			return { index, label: `${index + 1}. ${kind}`, selected: canvas!.getActiveObjects().includes(object) };
		});
		printDpi = worstDpi(images, pxPerMm);
	}

	function syncTextStyle(): void {
		if (!canvas || !fabric) return;
		const active = canvas.getActiveObject();
		if (!(active instanceof fabric.Textbox)) {
			selectedKind = null;
			return;
		}
		selectedKind = 'textbox';
		textFont = fontId(active.fontFamily);
		textContent = active.text ?? '';
		textColor = String(active.fill ?? '#111111');
		textSize = Number((active as unknown as { fontSize?: number }).fontSize ?? 48);
		textAlign = (active as unknown as { textAlign?: 'left' | 'center' | 'right' }).textAlign ?? 'center';
		textBold = (active as unknown as { fontWeight?: string }).fontWeight === 'bold';
		textItalic = (active as unknown as { fontStyle?: string }).fontStyle === 'italic';
	}

	function capture(): void {
		if (!canvas || restoringHistory) return;
		const json = JSON.stringify(canvas.toObject(['id']));
		if (historyIndex >= 0 && history[historyIndex] === json) return;
		// The first snapshot is the opened state, not a change.
		const initial = historyIndex < 0;
		history = [...history.slice(0, historyIndex + 1), json].slice(-50);
		historyIndex = history.length - 1;
		refreshLayers();
		if (!initial) markChanged();
	}

	function browserStorage(): Storage | null {
		try {
			return localStorage;
		} catch {
			return null;
		}
	}

	function localKey(id: string | null = designId): string {
		return draftKey(product.id, area?.id ?? '', id);
	}

	function markChanged(): void {
		revision += 1;
		dirty = true;
		pendingDraft = null;
		const payload = canvasPayload();
		if (!payload || !area) return;
		if (payload.objects.length === 0) clearDraft(browserStorage(), localKey());
		else writeDraft(browserStorage(), localKey(), { savedAt: Date.now(), printAreaId: area.id, canvas: payload });
	}

	async function restoreDraft(): Promise<void> {
		const draft = pendingDraft;
		pendingDraft = null;
		if (!draft || !canvas) return;
		const source = draft.canvas as unknown as DesignCanvas;
		await loadFonts(fontsInCanvas(source.objects));
		restoringHistory = true;
		try {
			await canvas.loadFromJSON(normalizeCanvas(source));
		} finally {
			restoringHistory = false;
		}
		canvas.backgroundColor = stageBackground();
		canvas.requestRenderAll();
		isEmpty = canvas.getObjects().length === 0;
		capture();
		message = 'Незбережені зміни відновлено';
	}

	function discardDraft(): void {
		pendingDraft = null;
		clearDraft(browserStorage(), localKey());
	}

	function scheduleCapture(): void {
		clearTimeout(snapshotTimer);
		snapshotTimer = setTimeout(capture, 250);
	}

	async function restoreHistory(index: number): Promise<void> {
		if (!canvas || index < 0 || index >= history.length) return;
		restoringHistory = true;
		try {
			await canvas.loadFromJSON(JSON.parse(history[index]));
			canvas.backgroundColor = stageBackground();
			canvas.requestRenderAll();
			historyIndex = index;
			isEmpty = canvas.getObjects().length === 0;
			refreshLayers();
			markChanged();
			updateQuality();
			syncTextStyle();
		} finally {
			restoringHistory = false;
		}
	}

	function undo(): void {
		if (historyIndex > 0) void restoreHistory(historyIndex - 1);
	}

	function redo(): void {
		if (historyIndex < history.length - 1) void restoreHistory(historyIndex + 1);
	}

	/**
	 * Keeps a textbox inside the print area after its text or style changed:
	 * slide it back, and if it is still too big, step the font size down.
	 * Returns true when the font had to shrink.
	 */
	function fitText(target: FabricObject): boolean {
		if (!fabric || !(target instanceof fabric.Textbox)) return false;
		let shrunk = false;
		for (let step = 0; step < 40; step++) {
			target.setCoords();
			const { dx, dy } = clampShift(target.getBoundingRect(), areaPx.width, areaPx.height);
			if (dx || dy) {
				target.set({ left: target.left + dx, top: target.top + dy });
				target.setCoords();
			}
			if (isInside(target.getBoundingRect(), areaPx.width, areaPx.height)) break;
			const size = target.fontSize ?? 48;
			if (size <= MIN_FONT_SIZE) break;
			target.set({ fontSize: Math.max(MIN_FONT_SIZE, Math.floor(size * 0.9)) });
			target.initDimensions();
			shrunk = true;
		}
		return shrunk;
	}

	function applyText(patch: Record<string, unknown>): void {
		if (!canvas || !fabric) return;
		const active = canvas.getActiveObject();
		if (!(active instanceof fabric.Textbox)) return;
		active.set(patch);
		active.initDimensions();
		if (fitText(active)) message = TEXT_SHRUNK;
		canvas.requestRenderAll();
		syncTextStyle();
		capture();
	}

	/** Text typed into the side panel: the way to edit text with a screen reader or on a phone. */
	function setText(value: string): void {
		if (!canvas || !fabric) return;
		const active = canvas.getActiveObject();
		if (!(active instanceof fabric.Textbox)) return;
		const text = clampText(value);
		if (text !== value) message = TEXT_TOO_LONG;
		active.set({ text });
		active.initDimensions();
		if (fitText(active)) message = TEXT_SHRUNK;
		canvas.requestRenderAll();
		syncTextStyle();
		refreshLayers();
		scheduleCapture();
	}

	/** Empty text is not allowed (FR-12), so a cleared textbox is removed. */
	function dropIfEmpty(target: FabricObject): void {
		if (!canvas || !fabric || !(target instanceof fabric.Textbox)) return;
		if ((target.text ?? '').trim()) return;
		canvas.remove(target);
		canvas.discardActiveObject();
		canvas.requestRenderAll();
		isEmpty = canvas.getObjects().length === 0;
		message = 'Порожній текст видалено';
	}

	async function applyFont(id: FontId): Promise<void> {
		if (!canvas || !fabric) return;
		const active = canvas.getActiveObject();
		if (!(active instanceof fabric.Textbox)) return;
		await loadFonts([id]);
		// Widths measured with a fallback font are cached per family; drop them.
		fabric.cache.clearFontCache(id);
		const patch: Record<string, unknown> = { fontFamily: id };
		if (!supportsItalic(id)) patch.fontStyle = 'normal';
		active.set(patch);
		active.initDimensions();
		if (fitText(active)) message = TEXT_SHRUNK;
		canvas.requestRenderAll();
		syncTextStyle();
		capture();
	}

	function moveLayer(index: number, direction: -1 | 1): void {
		if (!canvas) return;
		const object = canvas.getObjects()[index];
		if (!object) return;
		const target = index + direction;
		if (target < 0 || target >= canvas.getObjects().length) return;
		canvas.moveObjectTo(object, target);
		canvas.requestRenderAll();
		capture();
	}

	function selectLayer(index: number): void {
		if (!canvas) return;
		const object = canvas.getObjects()[index];
		if (!object) return;
		canvas.setActiveObject(object);
		canvas.requestRenderAll();
		refreshLayers();
		updateQuality();
		syncTextStyle();
	}

	// Unsaved changes: the browser's own dialog on reload or close, a confirm on in-app links.
	beforeNavigate(({ cancel, willUnload, to }) => {
		if (!dirty) return;
		if (willUnload) {
			cancel();
			return;
		}
		if (to?.url.pathname === location.pathname) return;
		if (!confirm('Зміни макета ще не збережені в профілі. Вийти з конструктора?')) cancel();
	});

	onMount(() => {
		if (!area || !canvasEl) return;
		let disposed = false;
		let observer: ResizeObserver | undefined;

		// ADR-0004: canvas coordinates are mockup pixels of the print area.
		const size = { width: 0, height: 0 };

		(async () => {
			let opened: Design | null = null;
			if (data.designId) {
				await restoreSession();
				if (!session.user) {
					message = 'Увійдіть, щоб відкрити збережений макет';
					return;
				}
				try {
					opened = await api<Design>(`/designs/${encodeURIComponent(data.designId)}`);
				} catch {
					message = 'Не вдалося відкрити макет';
					return;
				}
				if (opened.baseProduct && opened.baseProduct.id !== product.id) {
					await goto(`/editor/${opened.baseProduct.id}?design=${opened.id}`, { replaceState: true });
					return;
				}
				if (!['draft', 'rejected'].includes(opened.status)) {
					await goto(`/designs/${opened.id}`, { replaceState: true });
					return;
				}
			}

			fabric = await import('fabric');
			if (disposed || !canvasEl) return;
			// Visible handles that a finger can hit (Fabric's default is a 13 px hollow square).
			Object.assign(fabric.FabricObject.ownDefaults, {
				transparentCorners: false,
				cornerStyle: 'circle',
				cornerColor: '#ffffff',
				cornerStrokeColor: '#2563eb',
				borderColor: '#2563eb',
				cornerSize: matchMedia('(pointer: coarse)').matches ? 16 : 12,
				touchCornerSize: 40
			});
			// Text must be measured with the real faces, not a fallback (FR-13b).
			await loadFonts([DEFAULT_FONT, ...fontsInCanvas(opened?.canvas.objects)]);
			if (disposed || !canvasEl) return;
			(fabric.FabricObject as unknown as { customProperties: string[] }).customProperties = [
				'fileId'
			];

			if (opened?.canvas) {
				const fromDesign = canvasSize(opened.canvas);
				size.width = fromDesign.width;
				size.height = fromDesign.height;
				pxPerMm = opened.canvas.pxPerMm;
			} else {
				size.width = Math.round(area.widthMm * area.mockupPxPerMm);
				size.height = Math.round(area.heightMm * area.mockupPxPerMm);
				pxPerMm = area.mockupPxPerMm;
			}

			const width = size.width;
			const height = size.height;
			areaPx.width = width;
			areaPx.height = height;

			canvas = new fabric.Canvas(canvasEl, {
				width,
				height,
				backgroundColor: stageBackground(),
				preserveObjectStacking: true
			});

			const updateSelection = () => {
				const active = canvas?.getActiveObject();
				hasSelection = !!active;
				updateQuality();
				syncTextStyle();
				refreshLayers();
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

			canvas.on('object:added', ({ target }) => {
				remember(target);
				isEmpty = false;
				scheduleCapture();
			});
			canvas.on('object:removed', scheduleCapture);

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
			canvas.on('object:modified', () => {
				updateSelection();
				scheduleCapture();
			});
			canvas.on('text:changed', ({ target }) => {
				const text = target.text ?? '';
				if (textLength(text) > TEXT_MAX_LENGTH) {
					target.set({ text: clampText(text) });
					if (target.hiddenTextarea) target.hiddenTextarea.value = target.text;
					target.selectionStart = target.selectionEnd = target.text.length;
					target.initDimensions();
					message = TEXT_TOO_LONG;
				}
				if (fitText(target)) message = TEXT_SHRUNK;
				textContent = target.text;
				refreshLayers();
				scheduleCapture();
			});
			// Fabric still talks to the textbox after this event, so remove it a tick later.
			canvas.on('text:editing:exited', ({ target }) => void setTimeout(() => dropIfEmpty(target)));

			// Scale the view to the available space; object coordinates stay in canvas px.
			// On the mockup the zone's width comes from the placement, so the canvas fills it.
			const compact = matchMedia('(max-width: 900px)');
			const header = document.querySelector<HTMLElement>('.site-header');
			const fit = () => {
				stickyTop = header?.offsetHeight ?? 0;
				if (!canvas || !zoneEl) return;
				const maxHeight = window.innerHeight * (compact.matches ? 0.4 : 0.75);
				const scale = underlay
					? zoneEl.clientWidth / width
					: Math.min(1, zoneEl.clientWidth / width, maxHeight / height);
				if (!scale) return;
				canvas.setDimensions({ width: width * scale, height: height * scale });
				canvas.setZoom(scale);
			};
			fitView = fit;
			observer = new ResizeObserver(fit);
			if (stageEl) observer.observe(stageEl);
			if (header) observer.observe(header);
			// The height limit depends on the window height, which ResizeObserver does not see.
			window.addEventListener('resize', fit);
			// On a phone (about 120 px) or for a mug the zone on the mockup is tiny:
			// start with the flat zone there; "На товарі" switches back.
			if (underlay && zoneEl && zoneEl.clientWidth < MIN_MOCKUP_ZONE_PX) onProduct = false;
			fit();

			if (opened?.canvas) {
				restoringHistory = true;
				await canvas.loadFromJSON(normalizeCanvas(opened.canvas));
				restoringHistory = false;
				if (disposed) return;
				canvas.backgroundColor = stageBackground();
				canvas.requestRenderAll();
				designId = opened.id;
				savedMessage = `Відкрито «${opened.title ?? 'макет'}»`;
			}

			isEmpty = canvas.getObjects().length === 0;
			ready = true;
			refreshLayers();
			capture();
			// A backup newer than the last server save: offer it instead of applying silently.
			const backup = readDraft(browserStorage(), localKey(), area.id, Date.now());
			if (backup && JSON.stringify(backup.canvas.objects) !== JSON.stringify(canvasPayload()?.objects)) {
				pendingDraft = backup;
			}
			// FR-17: a signed-in user's draft is saved every 30 s, the first time included.
			autosaveTimer = setInterval(() => {
				const objectCount = canvas?.getObjects().length ?? 0;
				if (shouldAutosave({ signedIn: !!session.user, dirty, saving, objectCount })) {
					void saveDesign(true);
				}
			}, AUTOSAVE_INTERVAL_MS);
		})();

		return () => {
			disposed = true;
			clearInterval(autosaveTimer);
			clearTimeout(snapshotTimer);
			observer?.disconnect();
			if (fitView) window.removeEventListener('resize', fitView);
			void canvas?.dispose();
		};
	});

	async function addImage(file: File) {
		if (!fabric || !canvas) return;
		if (canvas.getObjects().length >= 20) {
			message = 'На макеті вже 20 об’єктів, більше не можна';
			return;
		}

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
			// Decode PNG/JPEG locally first: a too small picture fails in a moment
			// instead of after a full upload.
			if (file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) {
				const size = await readRasterSize(file);
				const dimensions = checkDimensions(size?.width ?? 0, size?.height ?? 0);
				if (!dimensions.ok) {
					message = dimensions.error;
					return;
				}
			}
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
		if (canvas.getObjects().length >= 20) {
			message = 'На макеті вже 20 об’єктів, більше не можна';
			return;
		}
		const width = canvas.getWidth() / canvas.getZoom();
		const height = canvas.getHeight() / canvas.getZoom();
		const textbox = new fabric.Textbox('Ваш текст', {
			left: width / 2,
			top: height / 2,
			originX: 'center',
			originY: 'center',
			width: width * 0.6,
			fontFamily: DEFAULT_FONT,
			fontSize: 48,
			// Light grey text vanished on white products; start with a readable colour.
			fill: contrastText(data.variant?.colorHex),
			textAlign: 'center',
			splitByGrapheme: true
		});
		// Стабільний id потрібен для персоналізації списком імен: бекенд шукає textbox за ним.
		(textbox as unknown as { id: string }).id = `txt-${crypto.randomUUID().slice(0, 8)}`;
		canvas.add(textbox);
		canvas.setActiveObject(textbox);
		canvas.requestRenderAll();
		savedMessage = '';
	}

	function canvasPayload() {
		if (!canvas || !area) return null;
		const json = canvas.toObject(['id']) as { objects?: Array<Record<string, unknown>> };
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
			pxPerMm,
			objects
		};
	}

	/** Concurrent calls (autosave and a click) share one request, so no second draft is created. */
	function saveDesign(auto = false): Promise<string | null> {
		saveInFlight ??= persist(auto).finally(() => {
			saveInFlight = null;
		});
		return saveInFlight;
	}

	function rememberDesignInUrl(id: string): void {
		// A reload then reopens the server draft instead of an empty canvas.
		const url = new URL(location.href);
		url.searchParams.set('design', id);
		void goto(url, { replace: true, shallow: true }).catch(() => {
			// The local backup still covers a reload.
		});
	}

	async function persist(auto: boolean): Promise<string | null> {
		if (!canvas || !area) return null;
		await restoreSession();
		if (!session.user) {
			if (!auto) savedMessage = 'Увійдіть, щоб зберегти макет';
			return null;
		}
		if (canvas.getObjects().length === 0) {
			if (!auto) savedMessage = 'Додайте хоча б один об’єкт на макет';
			return null;
		}

		saving = true;
		if (!auto) savedMessage = '';
		const startRevision = revision;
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
						title: `Макет ${name}`,
						canvas: payload
					})
				});
				designId = design.id;
				rememberDesignInUrl(design.id);
			}
			dirty = revision !== startRevision;
			if (!dirty) clearDraft(browserStorage(), localKey(null), localKey());
			const time = new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
			savedMessage = auto ? `Автозбережено о ${time}` : 'Макет збережено';
			return designId;
		} catch (cause) {
			const reason = cause instanceof ApiError ? saveErrorMessage(cause) : 'Не вдалося зберегти макет';
			savedMessage = auto ? `Автозбереження не вдалося. ${reason}` : reason;
			return null;
		} finally {
			saving = false;
		}
	}

	async function saveAndAdd(sample = false) {
		refreshLayers();
		if (cartBlocked) return;
		let id = await saveDesign();
		// An autosave may have been in flight with an older canvas.
		if (id && dirty) id = await saveDesign();
		if (!id || !data.variant) return;
		cart.add({
			productId: product.id,
			variantId: data.variant.id,
			designId: id,
			quantity: 1,
			isSample: sample,
			productName: name,
			variantName: variantLabel(data.variant),
			unitPriceMinor: product.basePriceMinor + data.variant.priceDeltaMinor,
			currency: product.currency,
			imageUrl: variantArt(product, data.variant.colorName)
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
		isEmpty = canvas.getObjects().length === 0;
	}

	function openPreview() {
		const payload = canvasPayload();
		if (!payload) return;
		previewOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		previewCanvas = payload;
		previewOpen = true;
	}

	function onPreviewClosed() {
		previewOpen = false;
		previewOpener?.focus();
	}

	function nudge(target: FabricObject, dx: number, dy: number) {
		if (!canvas) return;
		target.set({ left: target.left + dx, top: target.top + dy });
		target.setCoords();
		const shift = clampShift(target.getBoundingRect(), areaPx.width, areaPx.height);
		if (shift.dx || shift.dy) {
			target.set({ left: target.left + shift.dx, top: target.top + shift.dy });
			target.setCoords();
		}
		canvas.requestRenderAll();
		// Debounced, so holding an arrow key makes one undo step.
		scheduleCapture();
	}

	function onKeydown(event: KeyboardEvent) {
		if (!canvas || !ready || previewOpen) return;
		const typing =
			isTypingTarget(event.target as HTMLElement | null) ||
			isTypingTarget(document.activeElement as HTMLElement | null);
		const action = editorShortcut(event, typing);
		if (!action) return;
		const active = canvas.getActiveObject();
		if (action.type === 'undo' || action.type === 'redo') {
			event.preventDefault();
			if (action.type === 'undo') undo();
			else redo();
			return;
		}
		if (!active) return;
		event.preventDefault();
		if (action.type === 'delete') removeSelected();
		else if (action.type === 'deselect') {
			canvas.discardActiveObject();
			canvas.requestRenderAll();
		} else nudge(active, action.dx, action.dy);
	}
</script>

<svelte:window onkeydown={onKeydown} />

<svelte:head>
	<title>Конструктор — {name} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<a class="btn btn-ghost btn-sm" href={productPath(product)}>← {name}</a>
	<h1>Конструктор</h1>
	{#if data.variant}
		<p class="variant">{colorName(data.variant.colorName)}, {sizeName(data.variant.size)}</p>
	{/if}

	{#if !area}
		<p role="alert">Для цього товару ще не налаштована зона друку.</p>
	{:else}
		{#if pendingDraft}
			<div class="restore" role="status">
				<p>
					Є незбережені зміни від
					{new Date(pendingDraft.savedAt).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })}.
				</p>
				<button type="button" onclick={() => void restoreDraft()}>Відновити</button>
				<button type="button" class="secondary" onclick={discardDraft}>Відкинути</button>
			</div>
		{/if}
		<div class="layout" style:--sticky-top="{stickyTop}px">
			<div class="tools" id="editor-tools" class:collapsed={!toolsOpen}>
				<button
					type="button"
					class="secondary tools-toggle"
					aria-expanded={toolsOpen}
					aria-controls="editor-tools"
					onclick={() => (toolsOpen = !toolsOpen)}
				>
					{toolsOpen ? 'Сховати інструменти ▴' : 'Інструменти ▾'}
				</button>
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
				<p class="hint">PNG, JPG або SVG, до 20 МБ, від {MIN_IMAGE_SIDE_PX}×{MIN_IMAGE_SIDE_PX} px</p>
				<button type="button" class="secondary" onclick={addText} disabled={!ready || busy}>
					Додати текст
				</button>
				<div class="tool-row">
					<button
						type="button"
						class="secondary"
						onclick={undo}
						disabled={historyIndex <= 0}
						title="Ctrl+Z"
						aria-keyshortcuts="Control+Z Meta+Z"
					>
						↶ Скасувати
					</button>
					<button
						type="button"
						class="secondary"
						onclick={redo}
						disabled={historyIndex >= history.length - 1}
						title="Ctrl+Y або Ctrl+Shift+Z"
						aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"
					>
						↷ Повторити
					</button>
				</div>
				<p class="hint">Delete — видалити, стрілки — зсунути (із Shift на 10 px), Esc — зняти виділення</p>
				{#if selectedKind === 'textbox'}
					<div class="text-panel">
						<label class="field">
							Текст
							<textarea
								rows="2"
								maxlength={TEXT_MAX_LENGTH}
								value={textContent}
								oninput={(event) => setText(event.currentTarget.value)}
								onblur={() => {
									const active = canvas?.getActiveObject();
									if (active) dropIfEmpty(active);
								}}
							></textarea>
							<span class="hint">{textLength(textContent)}/{TEXT_MAX_LENGTH}</span>
						</label>
						<label class="field">
							Шрифт
							<select value={textFont} onchange={(event) => void applyFont(fontId(event.currentTarget.value))}>
								{#each EDITOR_FONTS as font (font.id)}
									<option value={font.id}>{font.label}</option>
								{/each}
							</select>
						</label>
						<fieldset class="colors">
							<legend>Колір</legend>
							{#each TEXT_COLORS as color (color)}
								<button
									type="button"
									class="swatch"
									style:--swatch={color}
									aria-label={TEXT_COLOR_NAMES[color]}
									title={TEXT_COLOR_NAMES[color]}
									aria-pressed={textColor.toLowerCase() === color}
									onclick={() => applyText({ fill: color })}
								></button>
							{/each}
							<label class="swatch custom" title="Свій колір">
								<span class="visually-hidden">Свій колір</span>
								<input type="color" value={textColor} onchange={(event) => applyText({ fill: event.currentTarget.value })} />
							</label>
						</fieldset>
						<label class="field">
							Розмір, px
							<input
								type="number"
								min={MIN_FONT_SIZE}
								max={MAX_FONT_SIZE}
								value={textSize}
								onchange={(event) => {
									const size = clampFontSize(Number(event.currentTarget.value));
									event.currentTarget.value = String(size);
									applyText({ fontSize: size });
								}}
							/>
						</label>
						<div class="tool-row">
							<button type="button" class="secondary" aria-label="Вирівняти ліворуч" aria-pressed={textAlign === 'left'} onclick={() => applyText({ textAlign: 'left' })}>←</button>
							<button type="button" class="secondary" aria-label="Вирівняти по центру" aria-pressed={textAlign === 'center'} onclick={() => applyText({ textAlign: 'center' })}>↔</button>
							<button type="button" class="secondary" aria-label="Вирівняти праворуч" aria-pressed={textAlign === 'right'} onclick={() => applyText({ textAlign: 'right' })}>→</button>
							<button
								type="button"
								class="secondary"
								aria-pressed={textBold}
								aria-label="Жирний"
								onclick={() => applyText({ fontWeight: textBold ? 'normal' : 'bold' })}
							>
								<strong>Ж</strong>
							</button>
							<button
								type="button"
								class="secondary"
								aria-pressed={textItalic}
								aria-label="Курсив"
								title={supportsItalic(textFont) ? 'Курсив' : 'Шрифт Caveat не має курсиву'}
								disabled={!supportsItalic(textFont)}
								onclick={() => applyText({ fontStyle: textItalic ? 'normal' : 'italic' })}
							>
								<em>К</em>
							</button>
						</div>
					</div>
				{/if}
				<button type="button" class="secondary" onclick={removeSelected} disabled={!hasSelection}>
					Видалити вибране
				</button>
				<button type="button" class="secondary" onclick={() => void saveDesign()} disabled={!ready || saving}>
					{saving ? 'Зберігаємо…' : 'Зберегти макет'}
				</button>
				<button type="button" class="secondary" onclick={openPreview} disabled={!ready || busy}>
					Перегляд
				</button>
				<button
					type="button"
					onclick={() => void saveAndAdd()}
					disabled={!ready || saving || !data.variant || cartBlocked}
					aria-describedby={cartBlocked ? 'dpi-block' : undefined}
				>
					Додати в кошик
				</button>
				<button
					class="secondary"
					type="button"
					onclick={() => void saveAndAdd(true)}
					disabled={!ready || saving || !data.variant || cartBlocked}
					aria-describedby={cartBlocked ? 'dpi-block' : undefined}
				>
					Замовити зразок
				</button>
				{#if cartBlocked && printDpi}
					<p class="quality too_low" id="dpi-block" role="alert">
						Шар {printDpi.layer + 1}: {Math.round(printDpi.dpi)} DPI, для друку потрібно від {MIN_DPI} DPI.
						Зменште зображення або замініть його якіснішим.
					</p>
				{/if}
				{#if savedMessage}<p class="message" role="status">{savedMessage}</p>{/if}
				{#if designId}
					<p class="hint">Чернетка збережена · можна оформити замовлення</p>
				{:else if ready && session.restored && !session.user}
					<p class="hint">Зміни зберігаються лише в цьому браузері. Увійдіть, щоб зберегти макет у профілі.</p>
				{/if}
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
				{#if layers.length > 0}
					<div class="layers">
						<h2>Шари</h2>
						<ul>
							{#each layers as layer (layer.index)}
								<li>
									<button
										type="button"
										class="layer-name"
										aria-current={layer.selected ? 'true' : undefined}
										onclick={() => selectLayer(layer.index)}
									>
										{layer.label}
									</button>
									<button
										type="button"
										class="secondary"
										aria-label="Підняти шар"
										disabled={layer.index === layers.length - 1}
										onclick={() => moveLayer(layer.index, 1)}
									>↑</button>
									<button
										type="button"
										class="secondary"
										aria-label="Опустити шар"
										disabled={layer.index === 0}
										onclick={() => moveLayer(layer.index, -1)}
									>↓</button>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>

			<div
				class="stage"
				bind:this={stageEl}
				role="region"
				aria-label="Зона друку {area.widthMm}×{area.heightMm} мм"
				ondragover={(event) => event.preventDefault()}
				ondrop={onDrop}
			>
				{#if calibrated}
					<button type="button" class="secondary view-toggle" aria-pressed={onProduct} onclick={() => (onProduct = !onProduct)}>
						На товарі
					</button>
				{/if}
				<div
					class="mockup"
					class:on-product={underlay}
					style:--x="{placement.x}%"
					style:--y="{placement.y}%"
					style:--w="{placement.w}%"
				>
					{#if underlay}<img class="mockup-art" src={art} alt="" />{/if}
					<div class="print-zone" bind:this={zoneEl}>
						<canvas bind:this={canvasEl}></canvas>
					</div>
				</div>
				{#if !ready}
					<p class="loading">Завантаження конструктора…</p>
				{:else if isEmpty}
					<p class="stage-hint">Додайте зображення або текст, щоб побачити макет</p>
				{/if}
			</div>
		</div>

		{#if previewOpen && previewCanvas}
			<dialog
				bind:this={previewEl}
				class="preview-dialog"
				aria-labelledby="preview-title"
				onclose={onPreviewClosed}
				onclick={(event) => {
					// A click on the backdrop lands on the dialog itself, outside its box.
					const box = event.currentTarget.getBoundingClientRect();
					const inside =
						event.clientX >= box.left &&
						event.clientX <= box.right &&
						event.clientY >= box.top &&
						event.clientY <= box.bottom;
					if (!inside) previewEl?.close();
				}}
			>
				<div class="preview-head">
					<h2 id="preview-title">Перегляд на товарі</h2>
					<button type="button" class="secondary" onclick={() => previewEl?.close()}>
						Закрити
					</button>
				</div>
				<DesignPreview canvas={previewCanvas} product={product} art={art} />
			</dialog>
		{/if}
	{/if}
</main>

<style>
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

	.tools-toggle {
		display: none;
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
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		background: var(--surface);
		border: 1px solid var(--divider);
		border-radius: var(--radius-lg);
		padding: 1rem;
	}

	.view-toggle {
		align-self: flex-end;
		padding: 0.35rem 0.75rem;
		font-size: 0.85rem;
	}

	.view-toggle[aria-pressed='true'] {
		border-color: var(--accent);
	}

	.mockup {
		width: 100%;
	}

	.print-zone {
		display: grid;
		place-items: center;
	}

	.mockup.on-product {
		position: relative;
		width: min(100%, 75vh);
		aspect-ratio: 1;
	}

	.mockup-art {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		user-select: none;
		pointer-events: none;
	}

	.on-product .print-zone {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--w);
		display: block;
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

	.stage-hint {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		padding: 2rem;
		color: var(--muted);
		text-align: center;
		pointer-events: none;
	}

	.preview-dialog {
		position: fixed;
		inset: 0;
		width: min(32rem, calc(100vw - 2rem));
		max-height: calc(100vh - 2rem);
		margin: auto;
		padding: 1rem;
		overflow: auto;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--card);
		color: inherit;
	}

	.preview-dialog::backdrop {
		background: rgb(0 0 0 / 55%);
	}

	.layer-name[aria-current='true'] {
		border-color: var(--accent);
	}

	.preview-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.75rem;
	}

	.preview-head h2 {
		margin: 0;
		font-size: 1.1rem;
	}

	.tool-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.text-panel {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem;
		border: 1px solid var(--divider);
		border-radius: var(--radius-md);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.text-panel textarea {
		width: 100%;
		resize: vertical;
		font: inherit;
	}

	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.colors legend {
		margin-bottom: 0.35rem;
		padding: 0;
	}

	.swatch {
		position: relative;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 2px solid var(--border);
		border-radius: 50%;
		background: var(--swatch);
		cursor: pointer;
	}

	.swatch[aria-pressed='true'] {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}

	.swatch.custom {
		overflow: hidden;
		background: conic-gradient(#d64545, #f2b705, #2e7d32, #2255aa, #d64545);
	}

	.swatch.custom input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}

	.restore {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius-md);
	}

	.restore p {
		flex: 1 1 14rem;
		margin: 0;
	}

	.layers {
		display: grid;
		gap: 0.5rem;
	}

	.layers h2 {
		margin: 0;
		font-size: 0.95rem;
	}

	.layers ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}

	.layers li {
		display: flex;
		gap: 0.35rem;
		align-items: center;
	}

	.layer-name {
		flex: 1;
		text-align: left;
		background: var(--surface);
		border: 1px solid var(--divider);
		border-radius: var(--radius-sm);
		padding: 0.35rem 0.5rem;
		color: inherit;
		font: inherit;
	}

	/* Mobile: the product stays in view while the tools scroll underneath. */
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}

		.stage {
			order: -1;
			position: sticky;
			top: var(--sticky-top, 0);
			z-index: 5;
			padding: 0.5rem;
		}

		.tools-toggle {
			display: block;
		}

		.tools.collapsed > :not(.tools-toggle, .message, .quality) {
			display: none;
		}

		.mockup.on-product {
			width: min(100%, 40vh);
		}
	}
</style>

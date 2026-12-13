<script lang="ts">
	import { productName } from '#lib/i18n-catalog';
	import type { StaticCanvas } from 'fabric';
	import { canvasSize, normalizeCanvas, printPlacement, type DesignCanvas } from '#lib/design-preview';
	import { fontsInCanvas, loadFonts } from '#lib/editor/fonts';

	let {
		canvas,
		product,
		art
	}: {
		canvas: DesignCanvas | null;
		product: { slug: string; name: string };
		art: string;
	} = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let failed = $state(false);
	let renderer: StaticCanvas | undefined;

	const placement = $derived(printPlacement(product.slug));

	// Seed designs store rect/circle as {type:"shape", shape:"rect"}; Fabric
	// only knows the native types, so translate before loading.

	$effect(() => {
		const source = canvas;
		const element = canvasEl;
		if (!source || !element) return;

		let cancelled = false;
		void (async () => {
			try {
				const fabric = await import('fabric');
				if (cancelled) return;
				await loadFonts(fontsInCanvas(source.objects));
				if (cancelled) return;
				(
					fabric.FabricObject as unknown as { customProperties: string[] }
				).customProperties = ['fileId'];

				renderer?.dispose();
				const size = canvasSize(source);
				renderer = new fabric.StaticCanvas(element, {
					width: size.width,
					height: size.height
				});
				await renderer.loadFromJSON(normalizeCanvas(source));
				if (cancelled) return;
				renderer.requestRenderAll();
			} catch {
				failed = true;
			}
		})();

		return () => {
			cancelled = true;
		};
	});

	$effect(() => () => renderer?.dispose());
</script>

<figure class="mockup" style={`--x:${placement.x}%;--y:${placement.y}%;--w:${placement.w}%`}>
	<img src={art} alt={productName(product)} />
	<div class="print" aria-label="Макет на товарі">
		<canvas bind:this={canvasEl}></canvas>
	</div>
	{#if failed}
		<figcaption class="fallback">Не вдалося відтворити макет</figcaption>
	{/if}
</figure>

<style>
	.mockup {
		position: relative;
		margin: 0;
		line-height: 0;
	}

	img {
		display: block;
		width: 100%;
		height: auto;
	}

	.print {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--w);
		/* The canvas keeps the print area's aspect ratio. */
	}

	canvas {
		display: block;
		width: 100% !important;
		height: auto !important;
	}

	.fallback {
		position: absolute;
		inset: auto 0 0;
		padding: 0.5rem;
		background: rgb(0 0 0 / 60%);
		color: #fff;
		font-size: 0.85rem;
		line-height: 1.3;
		text-align: center;
	}
</style>

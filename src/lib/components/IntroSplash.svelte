<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * Заставка запуску: футболка бренду «розсипається» на частинки, і відкривається сайт.
	 *
	 * Рух частинок (синусоїдна хвиля, підйом, зменшення, згасання) взято з
	 * Disintegrate, https://github.com/ZachSaucier/Disintegrate, MIT,
	 * (c) 2018 Zach Saucier. Код переписаний під Svelte 5 і растеризацію без html2canvas:
	 * футболка малюється SVG прямо на canvas. Ліцензія: THIRD_PARTY_NOTICES.md.
	 *
	 * Показується один раз за сесію вкладки. Не показується при
	 * prefers-reduced-motion, а також за ?nointro. Натискання, Esc або Enter пропускають її.
	 */

	const SEEN_KEY = 'des-intro-seen';
	const APPEAR_MS = 650;
	const HOLD_MS = 450;
	const SNAP_MS = 1900;
	const FADE_MS = 450;
	// Кольори з app.css: --bg та --accent.
	const TEE_COLOR = '#e8e2d0';
	const PRINT_COLOR = '#262626';

	const TEE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
		<path fill="${TEE_COLOR}" d="M150 40c8 22 26 34 50 34s42-12 50-34l86 34 48 86-52 28-24-34v204c0 8-6 14-14 14H106c-8 0-14-6-14-14V154l-24 34-52-28 48-86z"/>
		<path fill="none" stroke="${PRINT_COLOR}" stroke-opacity=".18" stroke-width="6" d="M150 40c8 22 26 34 50 34s42-12 50-34"/>
		<text x="200" y="262" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="132" fill="${PRINT_COLOR}">Д</text>
	</svg>`;

	interface Particle {
		x: number;
		y: number;
		size: number;
		delay: number;
		color: number;
		sway: number;
		waves: number;
		rise: number;
		fade: number;
	}

	let active = $state(true);
	let fading = $state(false);
	let canvas: HTMLCanvasElement | undefined = $state();
	let frame = 0;
	let finish: (() => void) | undefined;

	const easeInOut = (power: number) => (t: number) =>
		t < 0.5 ? Math.pow(t * 2, power) / 2 : 1 - Math.pow(2 - t * 2, power) / 2;

	/** Нормалізоване випадкове число від -1 до 1 із щільністю біля нуля, як genNormalizedVal у Disintegrate. */
	function normal(): number {
		return (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
	}

	function loadTee(): Promise<HTMLImageElement> {
		return new Promise((resolve, reject) => {
			const image = new Image();
			image.onload = () => resolve(image);
			image.onerror = reject;
			image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(TEE_SVG)}`;
		});
	}

	function dismiss() {
		try {
			sessionStorage.setItem(SEEN_KEY, '1');
		} catch {
			// Приватний режим без сховища: заставка просто покажеться ще раз.
		}
		active = false;
	}

	onMount(() => {
		let seen = true;
		try {
			seen = sessionStorage.getItem(SEEN_KEY) === '1';
		} catch {
			// Сховище недоступне: не показуємо заставку, щоб не заблокувати сторінку.
		}
		const skip =
			seen ||
			matchMedia('(prefers-reduced-motion: reduce)').matches ||
			new URL(location.href).searchParams.has('nointro');
		if (skip) {
			active = false;
			return;
		}

		let cancelled = false;
		finish = () => {
			cancelled = true;
			cancelAnimationFrame(frame);
			dismiss();
		};

		void run();
		return () => {
			cancelled = true;
			cancelAnimationFrame(frame);
		};

		async function run() {
			let tee: HTMLImageElement;
			try {
				tee = await loadTee();
			} catch {
				dismiss();
				return;
			}
			if (cancelled || !canvas) return;

			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const width = window.innerWidth;
			const height = window.innerHeight;
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			const ctx = canvas.getContext('2d', { willReadFrequently: true });
			if (!ctx) {
				dismiss();
				return;
			}
			ctx.scale(dpr, dpr);

			// Розмір футболки залежить від вікна, але не більший за 340 px.
			const side = Math.round(Math.min(340, Math.min(width, height) * 0.62));
			const left = Math.round((width - side) / 2);
			const top = Math.round((height - side) / 2);

			// Знімаємо піксельну карту футболки й розбираємо її на частинки.
			const sample = document.createElement('canvas');
			sample.width = side;
			sample.height = side;
			const sctx = sample.getContext('2d', { willReadFrequently: true });
			if (!sctx) {
				dismiss();
				return;
			}
			sctx.drawImage(tee, 0, 0, side, side);
			const pixels = sctx.getImageData(0, 0, side, side).data;

			const step = side > 260 ? 3 : 2;
			const palette: string[] = [];
			const paletteIndex = new Map<string, number>();
			const particles: Particle[] = [];

			for (let y = 0; y < side; y += step) {
				for (let x = 0; x < side; x += step) {
					const i = (y * side + x) * 4;
					if (pixels[i + 3] < 128) continue;
					// Колір квантуємо, щоб малювати частинки групами, а не міняти fillStyle щоразу.
					const key = `${pixels[i] >> 3},${pixels[i + 1] >> 3},${pixels[i + 2] >> 3}`;
					let color = paletteIndex.get(key);
					if (color === undefined) {
						color = palette.length;
						paletteIndex.set(key, color);
						palette.push(`rgb(${pixels[i]},${pixels[i + 1]},${pixels[i + 2]})`);
					}
					particles.push({
						x: left + x,
						y: top + y,
						size: step + 1,
						// Розсипання йде хвилею зліва направо з розкидом, як клацання Таноса.
						delay: (x / side) * 0.55 + Math.random() * 0.2,
						color,
						sway: Math.round(60 * normal()),
						waves: ((normal() + 1) / 2) * 2 + 1,
						rise: Math.round(80 * ((normal() + 1) / 2)) + 30,
						fade: Math.round(((normal() + 1) / 2) * 3 + 1)
					});
				}
			}
			const byColor = palette.map((_, index) => particles.filter((p) => p.color === index));

			const start = performance.now();
			const total = APPEAR_MS + HOLD_MS + SNAP_MS;

			const draw = (now: number) => {
				if (cancelled || !ctx) return;
				const elapsed = now - start;
				ctx.clearRect(0, 0, width, height);

				const appear = Math.min(1, elapsed / APPEAR_MS);
				const snapT = Math.max(0, (elapsed - APPEAR_MS - HOLD_MS) / SNAP_MS);
				const scale = 0.86 + 0.14 * (1 - Math.pow(1 - appear, 3));

				ctx.save();
				ctx.globalAlpha = appear;
				// Масштаб навколо центру: футболка «виростає», а потім розсипається.
				ctx.translate(width / 2, height / 2);
				ctx.scale(scale, scale);
				ctx.translate(-width / 2, -height / 2);

				for (let c = 0; c < byColor.length; c++) {
					ctx.fillStyle = palette[c];
					for (const p of byColor[c]) {
						// Прогрес однієї частинки: до її затримки вона стоїть на місці у складі футболки.
						const t = Math.min(1, Math.max(0, (snapT - p.delay) / (1 - 0.75)));
						if (t >= 1) continue;
						const x = p.x + Math.sin(p.waves * Math.PI * t) * p.sway * t;
						const y = p.y - t * p.rise;
						const size = p.size * (1 - t * 0.9);
						ctx.globalAlpha = appear * (1 - easeInOut(p.fade)(t));
						ctx.fillRect(x - size / 2, y - size / 2, size, size);
					}
				}
				ctx.restore();

				// Фон розчиняється наприкінці розсипання, і під ним уже готовий сайт.
				if (!fading && elapsed > total - FADE_MS * 1.3) fading = true;
				if (elapsed >= total + FADE_MS) {
					dismiss();
					return;
				}
				frame = requestAnimationFrame(draw);
			};
			frame = requestAnimationFrame(draw);
		}
	});

	function onKey(event: KeyboardEvent) {
		if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') finish?.();
	}
</script>

<svelte:window onkeydown={active ? onKey : undefined} />

{#if active}
	<!-- Декоративний шар: екранні читалки пропускають його, а Esc або клік закривають. -->
	<div
		class="intro"
		class:intro-fading={fading}
		role="presentation"
		aria-hidden="true"
		onclick={() => finish?.()}
	>
		<canvas bind:this={canvas}></canvas>
	</div>
{/if}

<noscript><style>.intro { display: none; }</style></noscript>

<style>
	.intro {
		position: fixed;
		inset: 0;
		z-index: 1000;
		background: var(--bg, #262626);
		opacity: 1;
		transition: opacity 450ms ease;
		cursor: pointer;
	}

	.intro-fading {
		opacity: 0;
		pointer-events: none;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>

<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * Святковий сніг. Малюється лише після гідрації (не впливає на LCP),
	 * не малюється при prefers-reduced-motion, вимикається кнопкою з пам’яттю в localStorage.
	 */

	const OFF_KEY = 'des-snow-off';
	const FLAKES = 40;

	let ready = $state(false);
	let enabled = $state(true);

	// Детерміновані «випадкові» параметри: без Math.random, щоб сніг не стрибав між рендерами.
	const flakes = Array.from({ length: FLAKES }, (_, index) => {
		const seed = (index * 9301 + 49297) % 233280;
		const r = seed / 233280;
		return {
			x: (index * 37) % 100,
			size: 3 + ((index * 7) % 5),
			duration: 9 + r * 9,
			delay: -((index * 13) % 18),
			drift: Math.round((r - 0.5) * 80),
			opacity: 0.35 + ((index * 3) % 5) / 10
		};
	});

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		try {
			enabled = localStorage.getItem(OFF_KEY) !== '1';
		} catch {
			// Сховище недоступне: сніг просто лишається увімкненим.
		}
		ready = true;
	});

	function toggle() {
		enabled = !enabled;
		try {
			if (enabled) localStorage.removeItem(OFF_KEY);
			else localStorage.setItem(OFF_KEY, '1');
		} catch {
			// Без сховища вибір діє до перезавантаження.
		}
	}
</script>

{#if ready}
	{#if enabled}
		<div class="snow" aria-hidden="true">
			{#each flakes as flake, index (index)}
				<span
					class="flake"
					style:left="{flake.x}%"
					style:width="{flake.size}px"
					style:height="{flake.size}px"
					style:opacity={flake.opacity}
					style:animation-duration="{flake.duration}s"
					style:animation-delay="{flake.delay}s"
					style:--drift="{flake.drift}px"
				></span>
			{/each}
		</div>
	{/if}
	<button class="snow-toggle" type="button" aria-pressed={!enabled} onclick={toggle}>
		❄ {enabled ? 'Вимкнути сніг' : 'Увімкнути сніг'}
	</button>
{/if}

<style>
	.snow {
		position: fixed;
		inset: 0;
		z-index: 30;
		overflow: hidden;
		pointer-events: none;
	}

	.flake {
		position: absolute;
		top: -12px;
		border-radius: 50%;
		background: #f2f2f2;
		will-change: transform;
		animation-name: snow-fall;
		animation-timing-function: linear;
		animation-iteration-count: infinite;
	}

	@keyframes snow-fall {
		to {
			transform: translate3d(var(--drift), 105vh, 0);
		}
	}

	.snow-toggle {
		position: fixed;
		left: 1rem;
		bottom: 1rem;
		z-index: 31;
		padding: 0.4rem 0.75rem;
		border: 1px solid var(--divider);
		border-radius: 999px;
		background: rgb(38 38 38 / 88%);
		color: var(--text);
		font: inherit;
		font-size: 0.8rem;
		cursor: pointer;
	}

	.snow-toggle:hover {
		border-color: var(--border);
	}

	@media (prefers-reduced-motion: reduce) {
		.snow,
		.snow-toggle {
			display: none;
		}
	}
</style>

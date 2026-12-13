<script lang="ts">
	import type { ProductVariant } from '#lib/catalog';
	import { colorOptions, isInStock, sizesForColor } from '#lib/variants';
	import { colorName, sizeName } from '#lib/i18n-catalog';

	let {
		variants,
		selected = $bindable()
	}: { variants: ProductVariant[]; selected: ProductVariant | undefined } = $props();

	const colors = $derived(colorOptions(variants));
	const sizes = $derived(selected ? sizesForColor(variants, selected.colorName) : []);

	function pickColor(colorName: string) {
		const candidates = sizesForColor(variants, colorName);
		// Keep the current size if this color has it in stock.
		selected =
			candidates.find((v) => v.size === selected?.size && isInStock(v)) ??
			candidates.find(isInStock) ??
			candidates[0];
	}
</script>

<fieldset>
	<legend>Колір: <strong>{selected ? colorName(selected.colorName) : '—'}</strong></legend>
	<div class="options">
		{#each colors as color (color.name)}
			{@const soldOut = !sizesForColor(variants, color.name).some(isInStock)}
			<label class="swatch" title={soldOut ? `${colorName(color.name)} — розпродано` : colorName(color.name)}>
				<input
					type="radio"
					name="color"
					value={color.name}
					checked={selected?.colorName === color.name}
					onchange={() => pickColor(color.name)}
				/>
				<span class="chip" class:sold-out={soldOut} style:background={color.hex}></span>
				<span class="visually-hidden">{colorName(color.name)}{soldOut ? ', розпродано' : ''}</span>
			</label>
		{/each}
	</div>
</fieldset>

<fieldset>
	<legend>Розмір</legend>
	<div class="options">
		{#each sizes as variant (variant.id)}
			{@const soldOut = !isInStock(variant)}
			<label class="size" class:sold-out={soldOut}>
				<input
					type="radio"
					name="size"
					value={variant.size}
					checked={selected?.id === variant.id}
					disabled={soldOut}
					onchange={() => (selected = variant)}
				/>
				<span>{sizeName(variant.size)}</span>
				{#if soldOut}<span class="visually-hidden">, розпродано</span>{/if}
			</label>
		{/each}
	</div>
	{#if selected && !isInStock(selected)}
		<p class="note" role="status">Цей варіант розпродано.</p>
	{/if}
</fieldset>

<style>
	fieldset {
		border: none;
		padding: 0;
		margin: 0 0 1rem;
	}

	legend {
		margin-bottom: 0.5rem;
		color: var(--muted);
		font-size: 0.9rem;
	}

	legend strong {
		color: var(--text);
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	input {
		position: absolute;
		opacity: 0;
		width: 1px;
		height: 1px;
	}

	.swatch {
		cursor: pointer;
	}

	.chip {
		display: block;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		border: 1px solid var(--border);
		outline-offset: 2px;
	}

	.swatch input:checked + .chip {
		outline: 2px solid var(--accent);
	}

	.swatch input:focus-visible + .chip,
	.size:has(input:focus-visible) {
		outline: 3px solid var(--accent);
	}

	.chip.sold-out {
		opacity: 0.35;
	}

	.size {
		min-width: 3rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--divider);
		border-radius: var(--radius-sm);
		text-align: center;
		cursor: pointer;
		color: var(--text);
	}

	.size:has(input:checked) {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-text);
	}

	.size.sold-out {
		border-color: var(--divider);
		color: var(--subtle);
		text-decoration: line-through;
		cursor: not-allowed;
	}

	.note {
		color: var(--error);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>

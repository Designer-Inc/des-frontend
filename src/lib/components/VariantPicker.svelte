<script lang="ts">
	import type { ProductVariant } from '#lib/catalog';
	import { colorOptions, isInStock, sizesForColor } from '#lib/variants';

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
	<legend>Колір: <strong>{selected?.colorName ?? '—'}</strong></legend>
	<div class="options">
		{#each colors as color (color.name)}
			{@const soldOut = !sizesForColor(variants, color.name).some(isInStock)}
			<label class="swatch" title={soldOut ? `${color.name} — розпродано` : color.name}>
				<input
					type="radio"
					name="color"
					value={color.name}
					checked={selected?.colorName === color.name}
					onchange={() => pickColor(color.name)}
				/>
				<span class="chip" class:sold-out={soldOut} style:background={color.hex}></span>
				<span class="visually-hidden">{color.name}{soldOut ? ', розпродано' : ''}</span>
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
				<span>{variant.size}</span>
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
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 1px solid #999999;
		outline-offset: 2px;
	}

	.swatch input:checked + .chip {
		outline: 2px solid #111111;
	}

	.swatch input:focus-visible + .chip,
	.size:has(input:focus-visible) {
		outline: 3px solid #2563eb;
	}

	.chip.sold-out {
		opacity: 0.4;
	}

	.size {
		min-width: 3rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid #111111;
		border-radius: 0.375rem;
		text-align: center;
		cursor: pointer;
	}

	.size:has(input:checked) {
		background: #111111;
		color: #ffffff;
	}

	.size.sold-out {
		border-color: #bbbbbb;
		color: #999999;
		text-decoration: line-through;
		cursor: not-allowed;
	}

	.note {
		color: #b91c1c;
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

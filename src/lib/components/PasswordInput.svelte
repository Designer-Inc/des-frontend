<script lang="ts">
	let {
		label,
		value = $bindable(),
		name,
		autocomplete,
		minlength,
		hint
	}: {
		label: string;
		value: string;
		name: string;
		autocomplete: 'current-password' | 'new-password';
		minlength?: number;
		hint?: string;
	} = $props();

	let visible = $state(false);
</script>

<label class="field">
	{label}
	<span class="password-control">
		<input
			type={visible ? 'text' : 'password'}
			{name}
			{autocomplete}
			required
			{minlength}
			bind:value
		/>
		<button
			class="password-toggle"
			type="button"
			aria-pressed={visible}
			onclick={() => (visible = !visible)}
		>
			{visible ? 'Приховати' : 'Показати'}
		</button>
	</span>
	{#if hint}<span class="small subtle">{hint}</span>{/if}
</label>

<style>
	.password-control {
		position: relative;
		display: block;
	}

	.password-control input {
		width: 100%;
		padding-right: 6.5rem;
	}

	.password-toggle {
		position: absolute;
		top: 50%;
		right: 0.4rem;
		transform: translateY(-50%);
		padding: 0.3rem 0.45rem;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: 0.8rem;
		cursor: pointer;
	}

	.password-toggle:hover {
		color: var(--text);
	}
</style>

<script lang="ts">
	/** Рядок із причиною: для відхилення, приховування, повернення коштів. Порожню причину не відправляє. */
	let {
		label,
		submitLabel,
		placeholder = '',
		busy = false,
		required = true,
		onsubmit,
		oncancel
	}: {
		label: string;
		submitLabel: string;
		placeholder?: string;
		busy?: boolean;
		required?: boolean;
		onsubmit: (reason: string) => void;
		oncancel: () => void;
	} = $props();

	let reason = $state('');
	const valid = $derived(!required || reason.trim().length >= 3);

	function submit(event: SubmitEvent): void {
		event.preventDefault();
		if (valid && !busy) onsubmit(reason.trim());
	}
</script>

<form class="reason-form" onsubmit={submit}>
	<label class="field">
		{label}
		<textarea bind:value={reason} rows="2" maxlength="500" {placeholder} required={required}></textarea>
	</label>
	<div class="form-actions">
		<button class="btn btn-danger btn-sm" type="submit" disabled={!valid || busy}>
			{busy ? 'Зачекайте…' : submitLabel}
		</button>
		<button class="btn btn-ghost btn-sm" type="button" onclick={oncancel} disabled={busy}>Скасувати</button>
	</div>
</form>

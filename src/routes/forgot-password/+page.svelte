<script lang="ts">
	import { ApiError, api } from '#lib/api';

	let email = $state('');
	let pending = $state(false);
	let sent = $state(false);
	let error = $state<string | null>(null);

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		pending = true;
		error = null;
		try {
			await api<void>('/auth/password/forgot', {
				method: 'POST',
				body: JSON.stringify({ email: email.trim() })
			});
			sent = true;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Немає зв’язку з сервером';
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Відновлення пароля — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page" style="max-width: 30rem">
	<div class="card">
		<h1 style="font-size: 2rem">Відновлення пароля</h1>
		{#if sent}
			<p class="notice" role="status">
				Якщо акаунт з таким email існує, ми надіслали посилання для скидання пароля.
			</p>
			<a class="btn btn-secondary btn-block" href="/login">Повернутися до входу</a>
		{:else}
			<p class="muted">Вкажіть email, і ми надішлемо одноразове посилання.</p>
			<form onsubmit={submit} novalidate style="display: grid; gap: 1rem">
				<label class="field">
					Email
					<input type="email" name="email" autocomplete="email" required bind:value={email} />
				</label>
				{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
				<button class="btn btn-block" type="submit" disabled={pending}>
					{pending ? 'Надсилаємо…' : 'Надіслати посилання'}
				</button>
			</form>
			<p class="muted small" style="margin: 1.25rem 0 0">
				<a href="/login">Повернутися до входу</a>
			</p>
		{/if}
	</div>
</main>

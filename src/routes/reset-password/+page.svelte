<script lang="ts">
	import { page } from '$app/state';
	import { ApiError, api } from '#lib/api';
	import PasswordInput from '#lib/components/PasswordInput.svelte';

	const token = $derived(page.url.searchParams.get('token_hash') ?? page.url.searchParams.get('token') ?? '');
	let password = $state('');
	let confirm = $state('');
	let pending = $state(false);
	let done = $state(false);
	let error = $state<string | null>(null);

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		error = null;
		if (password.length < 8 || !/\d/.test(password)) {
			error = 'Пароль має містити щонайменше 8 символів і цифру';
			return;
		}
		if (password !== confirm) {
			error = 'Паролі не збігаються';
			return;
		}
		pending = true;
		try {
			await api<void>('/auth/password/reset', {
				method: 'POST',
				body: JSON.stringify({ token, newPassword: password })
			});
			done = true;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Немає зв’язку з сервером';
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Новий пароль — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page" style="max-width: 30rem">
	<div class="card">
		<h1 style="font-size: 2rem">Новий пароль</h1>
		{#if done}
			<p class="notice" role="status">Пароль змінено.</p>
			<a class="btn btn-block" href="/login">Увійти</a>
		{:else if !token}
			<p class="notice notice-error" role="alert">
				Посилання неповне. Запросіть новий лист для відновлення пароля.
			</p>
			<a class="btn btn-secondary btn-block" href="/forgot-password">Запросити лист</a>
		{:else}
			<form onsubmit={submit} novalidate style="display: grid; gap: 1rem">
				<PasswordInput label="Новий пароль" name="password" autocomplete="new-password" bind:value={password} />
				<PasswordInput label="Повторіть пароль" name="confirm" autocomplete="new-password" bind:value={confirm} />
				{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
				<button class="btn btn-block" type="submit" disabled={pending}>
					{pending ? 'Зберігаємо…' : 'Зберегти пароль'}
				</button>
			</form>
		{/if}
	</div>
</main>

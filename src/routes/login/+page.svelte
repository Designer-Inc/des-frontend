<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ApiError } from '#lib/api';
	import PasswordInput from '#lib/components/PasswordInput.svelte';
	import { login } from '#lib/session.svelte';

	let email = $state('');
	let password = $state('');
	let pending = $state(false);
	let error = $state<string | null>(null);
	let requestId = $state<string | null>(null);

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		pending = true;
		error = null;
		requestId = null;

		try {
			await login(email, password);
			const next = page.url.searchParams.get('next');
			await goto(next && next.startsWith('/') ? next : '/');
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.code === 'UNAUTHORIZED' ? 'Невірний email або пароль' : cause.message;
				requestId = cause.requestId;
			} else {
				error = 'Немає зв’язку з сервером';
			}
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Вхід — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page" style="max-width: 30rem">
	<div class="card">
		<h1 style="font-size: 2rem">Вхід</h1>
		<p class="muted">Увійдіть, щоб зберегти кошик і бачити історію замовлень.</p>

		<form onsubmit={submit} novalidate style="display: grid; gap: 1rem">
			<label class="field">
				Email
				<input type="email" name="email" autocomplete="email" required bind:value={email} />
			</label>

			<PasswordInput
				label="Пароль"
				name="password"
				autocomplete="current-password"
				bind:value={password}
			/>

			<p class="small" style="margin: -0.5rem 0 0; text-align: right">
				<a href="/forgot-password">Забули пароль?</a>
			</p>

			{#if error}
				<p class="notice notice-error" role="alert">
					{error}
					{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
				</p>
			{/if}

			<button class="btn btn-block" type="submit" disabled={pending}>
				{pending ? 'Входимо…' : 'Увійти'}
			</button>
		</form>

		<p class="muted small" style="margin: 1.25rem 0 0">
			Ще немає акаунта? <a href="/register">Зареєструватися</a>
		</p>
	</div>
</main>

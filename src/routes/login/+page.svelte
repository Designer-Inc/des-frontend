<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ApiError } from '#lib/api';
	import PasswordInput from '#lib/components/PasswordInput.svelte';
	import { login, loginWithGoogle } from '#lib/session.svelte';
	import { onMount } from 'svelte';

	interface GoogleCredentialResponse {
		credential: string;
	}
	interface GoogleIdentity {
		accounts: {
			id: {
				initialize(options: {
					client_id: string;
					callback: (response: GoogleCredentialResponse) => void;
				}): void;
				renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
			};
		};
	}

	let email = $state('');
	let password = $state('');
	let pending = $state(false);
	let error = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let googleEl: HTMLDivElement | undefined = $state();

	const googleClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '');

	onMount(() => {
		if (!googleClientId || !googleEl) return;
		const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity]');
		const setup = () => {
			const google = (window as unknown as { google?: GoogleIdentity }).google;
			if (!google || !googleEl) return;
			google.accounts.id.initialize({
				client_id: googleClientId,
				callback: (response) => void handleGoogle(response)
			});
			google.accounts.id.renderButton(googleEl, {
				theme: 'outline',
				size: 'large',
				text: 'continue_with',
				locale: 'uk'
			});
		};
		if (existing) {
			setup();
			return;
		}
		const script = document.createElement('script');
		script.src = 'https://accounts.google.com/gsi/client';
		script.async = true;
		script.dataset.googleIdentity = 'true';
		script.onload = setup;
		document.head.appendChild(script);
	});

	async function handleGoogle(response: GoogleCredentialResponse): Promise<void> {
		pending = true;
		error = null;
		try {
			await loginWithGoogle(response.credential);
			const next = page.url.searchParams.get('next');
			await goto(next && next.startsWith('/') ? next : '/');
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося увійти через Google';
		} finally {
			pending = false;
		}
	}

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

		{#if googleClientId}
			<div class="google-login" bind:this={googleEl}></div>
		{/if}

		<p class="muted small" style="margin: 1.25rem 0 0">
			Ще немає акаунта? <a href="/register">Зареєструватися</a>
		</p>
	</div>
</main>

<style>
	.google-login {
		display: flex;
		justify-content: center;
		margin-top: 1rem;
	}
</style>

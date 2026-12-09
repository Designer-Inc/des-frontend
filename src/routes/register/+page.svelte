<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';
	import { ApiError } from '#lib/api';
	import PasswordInput from '#lib/components/PasswordInput.svelte';
	import { login, register } from '#lib/session.svelte';

	let { data }: { data: PageData } = $props();

	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let fullName = $state('');
	let phone = $state('');
	let acceptTerms = $state(false);
	let acceptPrivacy = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let confirmationSent = $state(false);

	const legalReady = $derived(Boolean(data.termsVersion && data.privacyVersion));

	function validate(): string | null {
		if (fullName.trim().length < 2) return 'Вкажіть ім’я та прізвище';
		if (!email.includes('@')) return 'Вкажіть коректний email';
		if (password.length < 8 || !/\d/.test(password)) {
			return 'Пароль має містити щонайменше 8 символів і цифру';
		}
		if (password !== confirmPassword) return 'Паролі не збігаються';
		if (!acceptTerms || !acceptPrivacy) return 'Потрібна згода з умовами та політикою';
		if (!legalReady) return 'Не вдалося завантажити умови. Оновіть сторінку';
		return null;
	}

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		error = validate();
		requestId = null;

		if (error) {
			return;
		}

		pending = true;

		try {
			const result = await register({
				email: email.trim(),
				password,
				fullName: fullName.trim(),
				phone: phone.trim() || undefined,
				locale: 'uk',
				acceptTerms,
				acceptPrivacy,
				termsVersion: data.termsVersion,
				privacyVersion: data.privacyVersion
			});

			if (result.requiresEmailConfirmation) {
				confirmationSent = true;
			} else {
				if (!result.accessToken) {
					// Demo auth stub confirms the account immediately; open a session.
					await login(email.trim(), password);
				}
				await goto('/');
			}
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.code === 'CONFLICT' ? 'Цей email уже зареєстрований' : cause.message;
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
	<title>Реєстрація — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page" style="max-width: 34rem">
	<div class="card">
		<h1 style="font-size: 2rem">Реєстрація</h1>
		<p class="muted">Створіть акаунт, щоб зберігати замовлення й дизайни.</p>

		{#if confirmationSent}
			<div class="notice" role="status">
				<p>Ми надіслали лист для підтвердження. Перевірте пошту й увійдіть.</p>
				<a class="btn btn-sm" href="/login">До входу</a>
			</div>
		{:else}
			<form onsubmit={submit} novalidate style="display: grid; gap: 1rem">
				<div class="form-grid">
					<label class="field">
						Ім’я та прізвище
						<input
							type="text"
							name="fullName"
							autocomplete="name"
							required
							minlength="2"
							bind:value={fullName}
						/>
					</label>

					<label class="field">
						Телефон <span class="subtle">(необов’язково)</span>
						<input type="tel" name="phone" autocomplete="tel" bind:value={phone} />
					</label>
				</div>

				<label class="field">
					Email
					<input type="email" name="email" autocomplete="email" required bind:value={email} />
				</label>

				<PasswordInput
					label="Пароль"
					name="password"
					autocomplete="new-password"
					minlength={8}
					hint="Мінімум 8 символів, обов’язково цифра."
					bind:value={password}
				/>

				<PasswordInput
					label="Повторіть пароль"
					name="confirmPassword"
					autocomplete="new-password"
					minlength={8}
					bind:value={confirmPassword}
				/>

				<div style="display: grid; gap: 0.5rem">
					<label class="checkbox">
						<input type="checkbox" bind:checked={acceptTerms} />
						<span>Я приймаю умови використання</span>
					</label>
					<label class="checkbox">
						<input type="checkbox" bind:checked={acceptPrivacy} />
						<span>Я приймаю політику конфіденційності</span>
					</label>
				</div>

				{#if error}
					<p class="notice notice-error" role="alert">
						{error}
						{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
					</p>
				{/if}

				<button class="btn btn-block" type="submit" disabled={pending}>
					{pending ? 'Створюємо…' : 'Створити акаунт'}
				</button>
			</form>

			<p class="muted small" style="margin: 1.25rem 0 0">
				Вже маєте акаунт? <a href="/login">Увійти</a>
			</p>
		{/if}
	</div>
</main>

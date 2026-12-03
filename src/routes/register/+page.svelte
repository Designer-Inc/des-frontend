<script lang="ts">
	import { goto } from "$app/navigation";
	import type { PageData } from "./$types";
	import { ApiError } from "#lib/api";
	import { register } from "#lib/session.svelte";

	let { data }: { data: PageData } = $props();

	let email = $state("");
	let password = $state("");
	let fullName = $state("");
	let phone = $state("");
	let acceptTerms = $state(false);
	let acceptPrivacy = $state(false);
	let pending = $state(false);
	let error = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let confirmationSent = $state(false);

	const legalReady = $derived(Boolean(data.termsVersion && data.privacyVersion));

	function validate(): string | null {
		if (fullName.trim().length < 2) return "Вкажіть ім’я та прізвище";
		if (!email.includes("@")) return "Вкажіть коректний email";
		if (password.length < 8 || !/\d/.test(password)) {
			return "Пароль має містити щонайменше 8 символів і цифру";
		}
		if (!acceptTerms || !acceptPrivacy) return "Потрібна згода з умовами та політикою";
		if (!legalReady) return "Не вдалося завантажити умови. Оновіть сторінку";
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
				locale: "uk",
				acceptTerms,
				acceptPrivacy,
				termsVersion: data.termsVersion,
				privacyVersion: data.privacyVersion
			});

			if (result.requiresEmailConfirmation) {
				confirmationSent = true;
			} else {
				await goto("/");
			}
		} catch (cause) {
			if (cause instanceof ApiError) {
				error =
					cause.code === "CONFLICT" ? "Цей email уже зареєстрований" : cause.message;
				requestId = cause.requestId;
			} else {
				error = "Немає зв’язку з сервером";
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

<main id="main" class="page">
	<h1>Реєстрація</h1>

	{#if confirmationSent}
		<div class="notice" role="status">
			<p>Ми надіслали лист для підтвердження. Перевірте пошту й увійдіть.</p>
			<a href="/login">До входу</a>
		</div>
	{:else}
		<form onsubmit={submit} novalidate>
			<label>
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

			<label>
				Email
				<input type="email" name="email" autocomplete="email" required bind:value={email} />
			</label>

			<label>
				Пароль
				<input
					type="password"
					name="password"
					autocomplete="new-password"
					required
					minlength="8"
					bind:value={password}
				/>
				<small>Мінімум 8 символів, обов’язково цифра.</small>
			</label>

			<label>
				Телефон <span class="optional">(необов’язково)</span>
				<input type="tel" name="phone" autocomplete="tel" bind:value={phone} />
			</label>

			<div class="consents">
				<label class="check">
					<input type="checkbox" bind:checked={acceptTerms} />
					Я приймаю умови використання
				</label>
				<label class="check">
					<input type="checkbox" bind:checked={acceptPrivacy} />
					Я приймаю політику конфіденційності
				</label>
			</div>

			{#if error}
				<p class="error" role="alert">
					{error}
					{#if requestId}<small>Код запиту: {requestId}</small>{/if}
				</p>
			{/if}

			<button type="submit" disabled={pending}>{pending ? "Створюємо…" : "Створити акаунт"}</button>
		</form>

		<p class="helper">Вже маєте акаунт? <a href="/login">Увійти</a></p>
	{/if}
</main>

<style>
	.page {
		max-width: 28rem;
		margin: 0 auto;
		padding: 3rem 1.5rem;
	}

	h1 {
		margin: 0 0 1.5rem;
		font-size: 1.75rem;
	}

	form {
		display: grid;
		gap: 1rem;
	}

	label {
		display: grid;
		gap: 0.375rem;
		font-weight: 600;
	}

	input {
		padding: 0.5rem 0.625rem;
		border: 1px solid #b4b4b4;
		font: inherit;
	}

	small {
		font-weight: 400;
		color: #666666;
	}

	.optional {
		font-weight: 400;
		color: #777777;
	}

	.consents {
		display: grid;
		gap: 0.5rem;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 400;
	}

	.check input {
		width: 1rem;
		height: 1rem;
	}

	button {
		padding: 0.625rem 1rem;
		border: 1px solid #111111;
		background: #111111;
		color: #ffffff;
		font: inherit;
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.6;
		cursor: progress;
	}

	.error {
		display: grid;
		gap: 0.25rem;
		margin: 0;
		padding: 0.75rem;
		border-left: 3px solid #b3261e;
		background: #fdf1f0;
		color: #7a1c16;
	}

	.notice {
		display: grid;
		gap: 0.75rem;
		padding: 1.25rem;
		border: 1px solid #d4d4d4;
	}

	.notice p {
		margin: 0;
	}

	.helper {
		margin-top: 1.5rem;
		color: #555555;
	}
</style>

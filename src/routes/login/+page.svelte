<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { ApiError } from "#lib/api";
	import { login } from "#lib/session.svelte";

	let email = $state("");
	let password = $state("");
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
			const next = page.url.searchParams.get("next");
			await goto(next && next.startsWith("/") ? next : "/");
		} catch (cause) {
			if (cause instanceof ApiError) {
				error =
					cause.code === "UNAUTHORIZED" ? "Невірний email або пароль" : cause.message;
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
	<title>Вхід — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<h1>Вхід</h1>

	<form onsubmit={submit} novalidate>
		<label>
			Email
			<input type="email" name="email" autocomplete="email" required bind:value={email} />
		</label>

		<label>
			Пароль
			<input
				type="password"
				name="password"
				autocomplete="current-password"
				required
				bind:value={password}
			/>
		</label>

		{#if error}
			<p class="error" role="alert">
				{error}
				{#if requestId}<small>Код запиту: {requestId}</small>{/if}
			</p>
		{/if}

		<button type="submit" disabled={pending}>{pending ? "Входимо…" : "Увійти"}</button>
	</form>

	<p class="helper">Ще немає акаунта? <a href="/register">Зареєструватися</a></p>
</main>

<style>
	.page {
		max-width: 24rem;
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

	.helper {
		margin-top: 1.5rem;
		color: #555555;
	}
</style>

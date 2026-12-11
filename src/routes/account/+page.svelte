<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import type { User } from '#lib/auth';
	import { restoreSession, session, updateSessionUser } from '#lib/session.svelte';

	let ready = $state(false);
	let fullName = $state('');
	let phone = $state('');
	let locale = $state<'uk' | 'en'>('uk');
	let saving = $state(false);
	let error = $state<string | null>(null);
	let requestId = $state<string | null>(null);
	let saved = $state(false);

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account')}`, { replaceState: true });
				return;
			}
			fullName = session.user.fullName;
			phone = session.user.phone ?? '';
			locale = session.user.locale;
			ready = true;
		})();
	});

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		saving = true;
		error = null;
		requestId = null;
		saved = false;

		try {
			const user = await api<User>('/users/me', {
				method: 'PATCH',
				body: JSON.stringify({
					fullName: fullName.trim(),
					phone: phone.trim() || null,
					locale
				})
			});
			updateSessionUser(user);
			saved = true;
		} catch (cause) {
			if (cause instanceof ApiError) {
				error = cause.message;
				requestId = cause.requestId;
			} else {
				error = 'Немає зв’язку з сервером';
			}
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Профіль — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	{#if !ready}
		<p class="muted">Завантаження…</p>
	{:else if session.user}
		<div class="page-head">
			<div>
				<h1>Профіль</h1>
				<p>{session.user.email} · роль: {session.user.role}</p>
			</div>
			<a class="btn btn-secondary btn-sm" href="/account/orders">Мої замовлення</a>
		</div>

		<div class="two-column">
			<form class="card" onsubmit={submit} novalidate style="display: grid; gap: 1rem">
				<h2 style="margin: 0">Особисті дані</h2>
				<label class="field">
					Ім’я та прізвище
					<input bind:value={fullName} autocomplete="name" minlength="2" maxlength="120" required />
				</label>
				<label class="field">
					Телефон
					<input bind:value={phone} type="tel" autocomplete="tel" maxlength="30" />
				</label>
				<label class="field">
					Мова інтерфейсу
					<select bind:value={locale}>
						<option value="uk">Українська</option>
						<option value="en">English</option>
					</select>
				</label>

				{#if error}
					<p class="notice notice-error" role="alert">
						{error}
						{#if requestId}<span class="meta">Запит: {requestId}</span>{/if}
					</p>
				{/if}
				{#if saved}
					<p class="notice" role="status">Зміни збережено.</p>
				{/if}

				<button class="btn" type="submit" disabled={saving}>
					{saving ? 'Зберігаємо…' : 'Зберегти'}
				</button>
			</form>

			<aside class="summary-panel">
				<h2 style="margin-top: 0">Швидкі дії</h2>
				<div style="display: grid; gap: 0.5rem">
					<a class="btn btn-secondary" href="/account/orders">Історія замовлень</a>
					<a class="btn btn-secondary" href="/account/designs">Мої дизайни</a>
					<a class="btn btn-secondary" href="/account/author">Кабінет автора</a>
					<a class="btn btn-secondary" href="/account/company">Реквізити компанії</a>
					<a class="btn btn-secondary" href="/account/brand">Бібліотека бренду</a>
					<a class="btn btn-secondary" href="/account/notifications">Сповіщення</a>
					<a class="btn btn-secondary" href="/cart">Кошик</a>
				</div>
				<p class="small muted" style="margin-top: 1rem">
					Дані картки не зберігаються. Для видалення акаунта зверніться до підтримки.
				</p>
			</aside>
		</div>
	{/if}
</main>

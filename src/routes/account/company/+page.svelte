<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, ApiError } from '#lib/api';
	import {
		COMPANY_FIELDS,
		companyToDraft,
		emptyCompany,
		validateCompany,
		type CompanyField,
		type CompanyProfile
	} from '#lib/company';
	import { restoreSession, session } from '#lib/session.svelte';
	import { errorText } from '#lib/staff';

	let ready = $state(false);
	let draft = $state(emptyCompany());
	let verified = $state(false);
	let exists = $state(false);
	let saving = $state(false);
	let error = $state<string | null>(null);
	let saved = $state(false);
	let fieldErrors = $state<Partial<Record<CompanyField, string>>>({});

	// Після збереження повертаємо покупця в оформлення, якщо він прийшов звідти.
	const next = $derived(page.url.searchParams.get('next'));
	const nextSafe = $derived(next && next.startsWith('/') && !next.startsWith('//') ? next : null);

	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent('/account/company')}`, { replaceState: true });
				return;
			}
			try {
				const profile = await api<CompanyProfile>('/users/me/company');
				draft = companyToDraft(profile);
				verified = profile.isVerified;
				exists = true;
			} catch (cause) {
				// 404 означає, що реквізитів ще немає: показуємо порожню форму.
				if (!(cause instanceof ApiError && cause.status === 404)) {
					error = errorText(cause, 'Не вдалося завантажити реквізити');
				}
			}
			ready = true;
		})();
	});

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		saved = false;
		error = null;
		const result = validateCompany(draft);
		fieldErrors = result.errors;
		if (Object.keys(result.errors).length > 0) {
			error = 'Перевірте виділені поля';
			return;
		}

		saving = true;
		try {
			const profile = await api<CompanyProfile>('/users/me/company', {
				method: 'PUT',
				body: JSON.stringify(result.input)
			});
			draft = companyToDraft(profile);
			verified = profile.isVerified;
			exists = true;
			saved = true;
			if (nextSafe) await goto(nextSafe);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти реквізити');
			if (cause instanceof ApiError && cause.details) {
				const next: Partial<Record<CompanyField, string>> = {};
				for (const detail of cause.details) {
					const key = detail.field as CompanyField | undefined;
					if (key && key in draft && !next[key]) next[key] = detail.message;
				}
				fieldErrors = next;
			}
		} finally {
			saving = false;
		}
	}

	function clear(key: CompanyField): void {
		if (fieldErrors[key]) fieldErrors = { ...fieldErrors, [key]: undefined };
	}
</script>

<svelte:head>
	<title>Реквізити компанії — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<div class="page-head">
		<div>
			<h1>Реквізити компанії</h1>
			<p>Потрібні для оплати банківським переказом: за ними формується рахунок-фактура.</p>
		</div>
		<a class="btn btn-ghost btn-sm" href="/account">← Профіль</a>
	</div>

	{#if !ready}
		<p class="muted">Завантажуємо…</p>
	{:else}
		{#if nextSafe}
			<p class="notice" role="status">Заповніть реквізити, і ми повернемо вас назад.</p>
		{/if}
		{#if exists}
			<p class="small muted">
				Статус: <span class={`badge ${verified ? 'badge-success' : ''}`}>{verified ? 'Підтверджено' : 'Не підтверджено'}</span>
				Підтвердження робить команда; на виставлення рахунку воно не впливає.
			</p>
		{/if}

		<form class="card company-form" onsubmit={submit} novalidate>
			<div class="form-grid">
				{#each COMPANY_FIELDS as field (field.key)}
					<label class={`field ${field.span ? 'span-2' : ''}`}>
						{field.label}
						<input
							bind:value={draft[field.key]}
							oninput={() => clear(field.key)}
							aria-invalid={Boolean(fieldErrors[field.key])}
							autocomplete="off"
							inputmode={field.key === 'contactPhone' ? 'tel' : undefined}
						/>
						{#if fieldErrors[field.key]}
							<span class="small error">{fieldErrors[field.key]}</span>
						{:else if field.hint}
							<span class="small muted">{field.hint}</span>
						{/if}
					</label>
				{/each}
			</div>

			{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
			{#if saved && !nextSafe}<p class="notice" role="status">Реквізити збережено.</p>{/if}

			<div class="form-actions">
				<button class="btn" type="submit" disabled={saving}>{saving ? 'Зберігаємо…' : 'Зберегти'}</button>
			</div>
		</form>
	{/if}
</main>

<style>
	.company-form {
		display: grid;
		gap: 1rem;
		margin-top: 1rem;
	}
</style>

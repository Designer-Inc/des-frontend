<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, type Snippet } from 'svelte';
	import StaffNav from '#lib/components/StaffNav.svelte';
	import { restoreSession, session } from '#lib/session.svelte';
	import { STAFF_AREAS, type StaffArea } from '#lib/staff';

	/**
	 * Оболонка сторінок персоналу: перевіряє вхід і дозвіл, малює бічну навігацію та заголовок.
	 * Вміст (`children`) монтується лише коли доступ підтверджено, тож його onMount
	 * не шле запити до API без права.
	 */
	let {
		area,
		title,
		lead = '',
		actions,
		children
	}: {
		area: StaffArea;
		title: string;
		lead?: string;
		actions?: Snippet;
		children: Snippet;
	} = $props();

	let ready = $state(false);

	const config = $derived(STAFF_AREAS[area]);
	const allowed = $derived(ready && session.has(config.permission));
	onMount(() => {
		void (async () => {
			await restoreSession();
			if (!session.user) {
				await goto(`/login?next=${encodeURIComponent(page.url.pathname)}`, { replaceState: true });
				return;
			}
			ready = true;
		})();
	});
</script>

<svelte:head>
	<title>{config.title}: {title} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	{#if !ready}
		<p class="muted">Завантаження…</p>
	{:else if !allowed}
		<div class="empty-state">
			<h1>Немає доступу</h1>
			<p>Ця сторінка доступна лише персоналу. Увійдіть під відповідним акаунтом.</p>
			<a class="btn btn-secondary" href="/">На головну</a>
		</div>
	{:else}
		<div class="admin-shell">
			<StaffNav {area} />

			<section class="staff-content">
				<div class="page-head">
					<div>
						<h1>{title}</h1>
						{#if lead}<p>{lead}</p>{/if}
					</div>
					{#if actions}<div class="page-head-actions">{@render actions()}</div>{/if}
				</div>
				{@render children()}
			</section>
		</div>
	{/if}
</main>

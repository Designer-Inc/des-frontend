<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, type Snippet } from 'svelte';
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
	const links = $derived(config.links.filter((link) => session.has(link.permission)));
	const other = $derived(
		area === 'admin' && session.has('moderation:review')
			? { href: '/moderation/designs', label: 'Модерація' }
			: area === 'moderation' && session.has('admin:orders')
				? { href: '/admin', label: 'Адмінка' }
				: null
	);

	function isCurrent(href: string): boolean {
		const path = page.url.pathname;
		return path === href || (href !== '/admin' && path.startsWith(`${href}/`));
	}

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
			<nav class="admin-nav" aria-label={config.title}>
				{#each links as link (link.href)}
					<a href={link.href} aria-current={isCurrent(link.href) ? 'page' : undefined}>{link.label}</a>
				{/each}
				{#if other}
					<a class="admin-nav-other" href={other.href}>{other.label} →</a>
				{/if}
			</nav>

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

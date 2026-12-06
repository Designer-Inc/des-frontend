<script lang="ts">
	import { page } from '$app/state';
	import { session } from '#lib/session.svelte';
	import { STAFF_AREAS, type StaffArea } from '#lib/staff';

	/** Бічна навігація персоналу: показує лише розділи, на які в користувача є дозвіл. */
	let { area }: { area: StaffArea } = $props();

	const config = $derived(STAFF_AREAS[area]);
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
</script>

<nav class="admin-nav" aria-label={config.title}>
	{#each links as link (link.href)}
		<a href={link.href} aria-current={isCurrent(link.href) ? 'page' : undefined}>{link.label}</a>
	{/each}
	{#if other}
		<a class="admin-nav-other" href={other.href}>{other.label} →</a>
	{/if}
</nav>

<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{data.doc.title} — Дизайнер</title>
	<meta name="description" content={`${data.doc.title} сервісу «Дизайнер»`} />
</svelte:head>

<main id="main" class="page legal">
	<a class="btn btn-ghost btn-sm" href="/">← На головну</a>
	<h1>{data.doc.title}</h1>
	<p class="muted">Оновлено {data.doc.updated}</p>
	{#each data.doc.paragraphs as paragraph}
		<p>{paragraph}</p>
	{/each}
	<nav class="legal-nav" aria-label="Інші документи">
		<a href="/legal/terms">Умови</a>
		<a href="/legal/privacy">Конфіденційність</a>
		<a href="/legal/moderation">Модерація</a>
		<a href="/legal/cookies">Cookie</a>
	</nav>
</main>

<style>
	.legal {
		max-width: 48rem;
	}

	.legal-nav {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		margin-top: 2rem;
		padding-top: 1rem;
		border-top: 1px solid var(--divider);
	}
</style>

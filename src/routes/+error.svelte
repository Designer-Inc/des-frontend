<script lang="ts">
	import { page } from '$app/state';

	const title = $derived(
		page.status === 404
			? page.error?.message && page.error.message !== 'Not Found'
				? page.error.message
				: 'Сторінку не знайдено'
			: 'Щось пішло не так'
	);
</script>

<svelte:head>
	<title>{title} — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<p class="badge">{page.status}</p>
	<h1>{title}</h1>
	<p class="muted">
		{page.status === 404
			? 'Можливо, посилання застаріло або товар прибрали з каталогу.'
			: 'Спробуйте оновити сторінку трохи пізніше.'}
	</p>
	<a class="btn" href="/catalog">До каталогу</a>
</main>

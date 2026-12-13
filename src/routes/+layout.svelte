<script lang="ts">
	import { PUBLIC_FESTIVE } from '$app/env/public';
	import { goto, onNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { onMount } from 'svelte';
	import IntroSplash from '#lib/components/IntroSplash.svelte';
	import SnowOverlay from '#lib/components/SnowOverlay.svelte';
	import { isFestive, parseFestiveMode } from '#lib/season';
	import type { LayoutProps } from './$types';
	import { cart } from '#lib/cart.svelte';
	import { jsonLdScript, siteJsonLd } from '#lib/seo';
	import { logout, restoreSession, session } from '#lib/session.svelte';
	import '#lib/styles/app.css';

	let { children }: LayoutProps = $props();

	const current = $derived(page.url.pathname);
	const festive = isFestive(new Date(), parseFestiveMode(PUBLIC_FESTIVE));
	// Snow would get in the way of the editor canvas and the payment form.
	const showSnow = $derived(
		festive && !current.startsWith('/editor') && !current.startsWith('/checkout')
	);
	const isAdmin = $derived(session.has('admin:orders'));
	const isModerator = $derived(session.has('moderation:review'));
	const siteSchema = $derived(jsonLdScript(siteJsonLd(page.url.origin)));
	// The product page sets its own Open Graph tags; duplicates would confuse link previews.
	const ownOpenGraph = $derived(page.route.id === '/product/[slug]');
	const searchValue = $derived(
		current.startsWith('/catalog') || current === '/search'
			? (page.url.searchParams.get('q') ?? '')
			: ''
	);

	// Плавний перехід між сторінками через View Transitions API (рекомендований у SvelteKit спосіб).
	// Без підтримки браузера або при prefers-reduced-motion навігація лишається миттєвою.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	onMount(() => {
		cart.hydrate();
		void restoreSession();
	});

	function isActive(path: string): boolean {
		return path === '/' ? current === '/' : current.startsWith(path);
	}
</script>

<svelte:head>
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
	<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	{#if !ownOpenGraph}
		<meta property="og:type" content="website" />
		<meta property="og:site_name" content="Дизайнер" />
		<meta property="og:title" content="Дизайнер" />
		<meta
			property="og:description"
			content="Створи дизайн, обери товар і замов пілотний зразок зі знижкою"
		/>
		<meta property="og:image" content={new URL('/mockups/tshirt.png', page.url.origin).href} />
	{/if}
	<meta name="twitter:card" content="summary_large_image" />
	{@html siteSchema}
</svelte:head>

<IntroSplash />

<div class="nav-progress" class:nav-progress-active={navigating.to !== null} aria-hidden="true"></div>

<div class="site-shell" data-season={festive ? 'winter' : undefined}>
	<a class="skip-link" href="#main">Перейти до вмісту</a>

	<header class="site-header">
	<div class="container header-inner">
		<a class="logo" href="/" aria-label="Дизайнер — на головну">
			<span class="logo-mark" aria-hidden="true">Д</span>
			<span>Дизайнер</span>
		</a>

		<nav class="site-nav" aria-label="Основна навігація">
			<a href="/catalog" aria-current={isActive('/catalog') ? 'page' : undefined}>Каталог</a>
			<a href="/designs" aria-current={isActive('/designs') ? 'page' : undefined}>Дизайни</a>
			<a href="/cart" aria-current={isActive('/cart') ? 'page' : undefined}>
				Кошик{#if cart.count > 0}&nbsp;({#key cart.count}<span class="cart-count">{cart.count}</span>{/key}){/if}
			</a>
			{#if session.user}
				<a href="/account/orders" aria-current={isActive('/account/orders') ? 'page' : undefined}>
					Замовлення
				</a>
			{/if}
			{#if isModerator}
				<a href="/moderation/designs" aria-current={isActive('/moderation') ? 'page' : undefined}>Модерація</a>
			{/if}
			{#if isAdmin}
				<a href="/admin" aria-current={isActive('/admin') ? 'page' : undefined}>Адмінка</a>
			{/if}
		</nav>

		<form class="header-search" action="/search" method="get" role="search">
			<label class="visually-hidden" for="header-search-input">Пошук товарів</label>
			<input
				id="header-search-input"
				name="q"
				type="search"
				placeholder="Пошук футболок, худі, чашок…"
				value={searchValue}
			/>
		</form>

		<div class="header-actions">
			{#if session.user}
				<a
					class="header-user"
					href="/account"
					aria-current={current === '/account' ? 'page' : undefined}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<circle cx="12" cy="8" r="3.5" />
						<path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
					</svg>
					<span>{session.user.fullName}</span>
				</a>
				<button
					class="btn btn-ghost btn-sm"
					type="button"
					onclick={async () => {
						await logout();
						await goto('/login');
					}}
				>
					Вийти
				</button>
			{:else if session.restored}
				<a class="btn btn-secondary btn-sm" href="/login">Увійти</a>
				<a class="btn btn-sm" href="/register">Реєстрація</a>
			{/if}
		</div>
	</div>
</header>

{@render children()}

{#if showSnow}<SnowOverlay />{/if}

	<footer class="site-footer">
	<div class="container footer-inner">
		<div class="footer-brand">
			<a class="logo" href="/">
				<span class="logo-mark" aria-hidden="true">Д</span>
				<span>Дизайнер</span>
			</a>
			<p>Друк твого дизайну на футболках, худі, чашках і постерах. Демо-оплата й доставка Новою Поштою.</p>
		</div>
		<div class="footer-column">
			<h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg> Покупцям</h2>
			<ul>
				<li><a href="/catalog">Каталог</a></li>
				<li><a href="/cart">Кошик</a></li>
				<li><a href={session.user ? '/account/orders' : '/login?next=/account/orders'}>Замовлення</a></li>
			</ul>
		</div>
		<div class="footer-column">
			<h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10v9H3z"/><path d="M13 10h4l3 3v3h-7z"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/></svg> Доставка</h2>
			<ul>
				<li>Нова Пошта</li>
				<li>Відділення й поштомати</li>
				<li>1–3 робочі дні</li>
			</ul>
		</div>
		<div class="footer-column">
			<h2>Документи</h2>
			<ul>
				<li><a href="/legal/terms">Умови</a></li>
				<li><a href="/legal/privacy">Конфіденційність</a></li>
				<li><a href="/legal/moderation">Модерація</a></li>
				<li><a href="/legal/cookies">Cookie</a></li>
			</ul>
		</div>
		<div class="footer-column">
			<h2><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg> Контакти</h2>
			<ul>
				<li><a href="mailto:hello@dyzainer.ua">hello@dyzainer.ua</a></li>
				<li>Пн–Пт, 10:00–18:00</li>
			</ul>
		</div>
	</div>
	<div class="container footer-bottom">
		<span>© 2026 Дизайнер. Демонстраційний продукт.</span>
		<span>Оплата карткою · Дані картки не зберігаються</span>
	</div>
	</footer>
</div>

<style>
	.site-shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	.site-shell :global(main) {
		flex: 1 0 auto;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>

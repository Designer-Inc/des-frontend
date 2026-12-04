<script lang="ts">
	import { onMount } from "svelte";
	import type { LayoutProps } from "./$types";
	import { cart } from "#lib/cart.svelte";
	import { logout, restoreSession, session } from "#lib/session.svelte";

	let { children }: LayoutProps = $props();

	onMount(() => {
		cart.hydrate();
		void restoreSession();
	});
</script>

<a class="skip-link" href="#main">Перейти до вмісту</a>

<header class="site-header">
	<a class="brand" href="/">Дизайнер</a>
	<nav aria-label="Основна навігація">
		<a href="/catalog">Каталог</a>
		<a href="/cart">Кошик{cart.count > 0 ? ` (${cart.count})` : ""}</a>
		{#if session.user}
			<a href="/account/orders">Замовлення</a>
			<span class="who">{session.user.fullName}</span>
			<button type="button" onclick={() => void logout()}>Вийти</button>
		{:else if session.restored}
			<a href="/login">Вхід</a>
			<a href="/register">Реєстрація</a>
		{/if}
	</nav>
</header>

{@render children()}

<style>
	.skip-link {
		position: absolute;
		left: -9999px;
	}

	.skip-link:focus {
		left: 1rem;
		top: 1rem;
		padding: 0.5rem 0.75rem;
		background: #ffffff;
		border: 2px solid #111111;
	}

	.site-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.5rem;
		padding: 1rem 1.5rem;
		border-bottom: 1px solid #e4e4e4;
	}

	.brand {
		font-weight: 700;
		font-size: 1.125rem;
		color: #111111;
		text-decoration: none;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	nav a {
		color: #111111;
	}

	.who {
		color: #555555;
	}

	nav button {
		padding: 0.25rem 0.75rem;
		border: 1px solid #111111;
		background: transparent;
		font: inherit;
		cursor: pointer;
	}
</style>

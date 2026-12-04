<script lang="ts">
	import { api, ApiError } from '#lib/api';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let pending = $state<'success' | 'failed' | null>(null);
	let done = $state<'success' | 'failed' | null>(null);
	let error = $state<string | null>(null);

	async function complete(status: 'success' | 'failed'): Promise<void> {
		pending = status;
		error = null;
		try {
			await api(`/dev/payments/${data.paymentId}/complete`, {
				method: 'POST',
				body: JSON.stringify({ status })
			});
			done = status;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Не вдалося завершити платіж';
		} finally {
			pending = null;
		}
	}
</script>

<svelte:head>
	<title>Demo-оплата — Дизайнер</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="page">
	<h1>Demo-сторінка оплати</h1>
	<p class="muted">Це заглушка LiqPay. Дані картки нікуди не надсилаються.</p>

	{#if done === 'success'}
		<p class="success" role="status">Оплату підтверджено.</p>
		<a class="button" href="/account/orders">До історії замовлень</a>
	{:else if done === 'failed'}
		<p class="error" role="status">Оплату відхилено. Замовлення чекає на повторну спробу.</p>
		<a class="button" href="/account/orders">До історії замовлень</a>
	{:else}
		<div class="actions">
			<button class="button" type="button" onclick={() => void complete('success')} disabled={pending !== null}>
				{pending === 'success' ? 'Підтверджуємо…' : 'Success'}
			</button>
			<button class="button secondary" type="button" onclick={() => void complete('failed')} disabled={pending !== null}>
				{pending === 'failed' ? 'Відхиляємо…' : 'Fail'}
			</button>
		</div>
		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}
	{/if}
</main>

<style>
	.page {
		max-width: 32rem;
		margin: 0 auto;
		padding: 2rem 1rem;
		font-family: system-ui, sans-serif;
	}

	.muted {
		color: #555555;
	}

	.actions {
		display: flex;
		gap: 0.75rem;
		margin-top: 1rem;
	}

	.button {
		display: inline-block;
		padding: 0.75rem 1.25rem;
		border: 1px solid #111111;
		border-radius: 0.5rem;
		background: #111111;
		color: #ffffff;
		font: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	.button.secondary {
		background: transparent;
		color: #111111;
	}

	.button:disabled {
		opacity: 0.6;
		cursor: wait;
	}

	.success {
		color: #166534;
	}

	.error {
		color: #b91c1c;
	}
</style>

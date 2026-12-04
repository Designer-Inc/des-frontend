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

<main id="main" class="page" style="max-width: 34rem">
	<div class="card">
		<span class="badge badge-accent">Demo LiqPay</span>
		<h1 style="font-size: 2rem; margin-top: 0.75rem">Demo-сторінка оплати</h1>
		<p class="muted">Це заглушка платіжного провайдера. Дані картки нікуди не надсилаються.</p>

		{#if done === 'success'}
			<p class="notice" role="status">Оплату підтверджено.</p>
			<a class="btn" href="/account/orders">До історії замовлень</a>
		{:else if done === 'failed'}
			<p class="notice notice-error" role="status">Оплату відхилено. Замовлення чекає на повторну спробу.</p>
			<a class="btn" href="/account/orders">До історії замовлень</a>
		{:else}
			<div style="display: flex; gap: 0.75rem; margin-top: 1rem">
				<button class="btn" type="button" onclick={() => void complete('success')} disabled={pending !== null}>
					{pending === 'success' ? 'Підтверджуємо…' : 'Success'}
				</button>
				<button class="btn btn-secondary" type="button" onclick={() => void complete('failed')} disabled={pending !== null}>
					{pending === 'failed' ? 'Відхиляємо…' : 'Fail'}
				</button>
			</div>
			{#if error}
				<p class="notice notice-error" role="alert" style="margin-top: 1rem">{error}</p>
			{/if}
		{/if}
	</div>
</main>

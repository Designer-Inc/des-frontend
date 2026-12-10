<script lang="ts">
	import { page } from '$app/state';
	import { api, ApiError } from '#lib/api';
	import ProductForm from '#lib/components/ProductForm.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import {
		draftFromProduct,
		type DraftIssue,
		type ProductAggregateInput,
		type ProductDraft,
		type ProductResponse
	} from '#lib/catalog-admin';
	import { errorText } from '#lib/staff';
	import { onMount } from 'svelte';

	let draft = $state<ProductDraft | null>(null);
	let title = $state('Товар');
	let loading = $state(true);
	let saving = $state(false);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(page.url.searchParams.has('created') ? 'Товар створено' : null);
	let serverIssues = $state<DraftIssue[]>([]);

	function apply(product: ProductResponse): void {
		draft = draftFromProduct(product);
		title = product.name;
	}

	onMount(() => {
		void (async () => {
			try {
				apply(await api<ProductResponse>(`/admin/products/${page.params.id}`));
			} catch (cause) {
				error = errorText(cause, 'Не вдалося завантажити товар');
			} finally {
				loading = false;
			}
		})();
	});

	async function save(input: ProductAggregateInput): Promise<void> {
		saving = true;
		error = null;
		notice = null;
		serverIssues = [];
		try {
			apply(
				await api<ProductResponse>(`/admin/products/${page.params.id}`, {
					method: 'PUT',
					body: JSON.stringify(input)
				})
			);
			notice = 'Зміни збережено';
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти товар');
			if (cause instanceof ApiError && cause.details) {
				serverIssues = cause.details.map((item) => ({ field: item.field ?? '', message: item.message }));
			}
		} finally {
			saving = false;
		}
	}
</script>

<StaffPage area="admin" {title} lead="Збереження замінює варіанти, зони друку, знижки й фото разом, в одній транзакції.">
	{#snippet actions()}
		<a class="btn btn-ghost" href="/admin/catalog">← До списку</a>
	{/snippet}

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading}
		<p class="muted">Завантажуємо…</p>
	{:else if draft}
		<ProductForm bind:draft {saving} {serverIssues} submitLabel="Зберегти" onsave={(input) => void save(input)} />
	{/if}
</StaffPage>

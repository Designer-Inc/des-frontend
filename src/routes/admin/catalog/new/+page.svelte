<script lang="ts">
	import { goto } from '$app/navigation';
	import { api, ApiError } from '#lib/api';
	import ProductForm from '#lib/components/ProductForm.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { emptyDraft, type DraftIssue, type ProductAggregateInput } from '#lib/catalog-admin';
	import { errorText } from '#lib/staff';

	let draft = $state(emptyDraft());
	let saving = $state(false);
	let error = $state<string | null>(null);
	let serverIssues = $state<DraftIssue[]>([]);

	async function save(input: ProductAggregateInput): Promise<void> {
		saving = true;
		error = null;
		serverIssues = [];
		try {
			const product = await api<{ id: string }>('/admin/products', {
				method: 'POST',
				body: JSON.stringify(input)
			});
			await goto(`/admin/catalog/${product.id}?created`, { replaceState: true });
		} catch (cause) {
			error = errorText(cause, 'Не вдалося створити товар');
			if (cause instanceof ApiError && cause.details) {
				serverIssues = cause.details.map((item) => ({ field: item.field ?? '', message: item.message }));
			}
		} finally {
			saving = false;
		}
	}
</script>

<StaffPage area="admin" title="Новий товар">
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}
	<ProductForm bind:draft {saving} {serverIssues} submitLabel="Створити товар" onsave={(input) => void save(input)} />
</StaffPage>

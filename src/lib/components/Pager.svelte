<script lang="ts">
	import { pageCount, type PageMeta } from '#lib/staff';

	let { meta, onpage }: { meta: PageMeta; onpage: (page: number) => void } = $props();
</script>

{#if meta.total > meta.limit}
	<nav class="pagination" aria-label="Сторінки">
		{#if meta.page > 1}
			<button class="btn btn-secondary btn-sm" type="button" onclick={() => onpage(meta.page - 1)}>
				← Попередня
			</button>
		{/if}
		<span class="muted small">Сторінка {meta.page} з {pageCount(meta)}</span>
		{#if meta.hasMore}
			<button class="btn btn-secondary btn-sm" type="button" onclick={() => onpage(meta.page + 1)}>
				Наступна →
			</button>
		{/if}
	</nav>
{/if}

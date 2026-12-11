import { apiFetch } from '#lib/server/api';
import type { ProductList } from '#lib/catalog';
import type { DesignList } from '#lib/designs';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const q = (event.url.searchParams.get('q') ?? '').trim().slice(0, 100);
	if (!q) return { q, products: null, designs: null };

	const [productsRes, designsRes] = await Promise.all([
		apiFetch(event, `/search?q=${encodeURIComponent(q)}&limit=12`),
		apiFetch(event, `/designs?q=${encodeURIComponent(q)}&limit=8`)
	]);

	const search = productsRes.ok
		? ((await productsRes.json()) as { products: ProductList['items'] })
		: { products: [] };
	const designs = designsRes.ok
		? ((await designsRes.json()) as DesignList)
		: { items: [], page: 1, limit: 8, total: 0, hasMore: false };

	return { q, products: search.products, designs };
};

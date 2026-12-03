import { error } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import { CATALOG_PAGE_SIZE, type Category, type ProductList } from '#lib/catalog';
import type { PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async (event) => {
	const { url, setHeaders } = event;

	const pageParam = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
	const categoryParam = url.searchParams.get('category');
	const categoryId = categoryParam && UUID.test(categoryParam) ? categoryParam : null;

	const query = new URLSearchParams({ page: String(page), limit: String(CATALOG_PAGE_SIZE) });
	if (categoryId) query.set('categoryId', categoryId);

	const [productsRes, categoriesRes] = await Promise.all([
		apiFetch(event, `/products?${query}`),
		apiFetch(event, '/categories')
	]);

	if (!productsRes.ok) {
		throw error(502, 'Не вдалося завантажити каталог');
	}

	const products = (await productsRes.json()) as ProductList;
	const categories = categoriesRes.ok
		? ((await categoriesRes.json()) as { items: Category[] }).items
		: [];

	// Public page: cache at the edge to keep Worker CPU low (ADR-0006).
	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { products, categories, categoryId };
};

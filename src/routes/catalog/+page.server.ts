import { error } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import { CATALOG_PAGE_SIZE, type Category, type ProductList } from '#lib/catalog';
import type { PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SORTS = ['newest', 'price_asc', 'price_desc', 'popular'] as const;

export const load: PageServerLoad = async (event) => {
	const { url, setHeaders } = event;

	const pageParam = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
	const categoryParam = url.searchParams.get('category');
	const categoryId = categoryParam && UUID.test(categoryParam) ? categoryParam : null;
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const sortParam = url.searchParams.get('sort') ?? 'newest';
	const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'newest';

	const query = new URLSearchParams({
		page: String(page),
		limit: String(CATALOG_PAGE_SIZE),
		sort
	});
	if (categoryId) query.set('categoryId', categoryId);
	if (q) query.set('q', q);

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

	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { products, categories, categoryId, q, sort };
};

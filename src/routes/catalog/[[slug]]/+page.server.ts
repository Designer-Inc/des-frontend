import { error, redirect } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import { findCategoryBySlug, loadCategories } from '#lib/server/catalog';
import { CATALOG_PAGE_SIZE, catalogPath, ukSlug, type ProductList } from '#lib/catalog';
import type { PageServerLoad } from './$types';

const SORTS = ['newest', 'price_asc', 'price_desc', 'popular'] as const;

export const load: PageServerLoad = async (event) => {
	const { url, params, setHeaders } = event;

	const pageParam = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const sortParam = url.searchParams.get('sort') ?? 'newest';
	const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'newest';

	const categories = await loadCategories(event);

	// Old links filtered by id: /catalog?category=c000... → /catalog/drinkware.
	const legacyCategory = url.searchParams.get('category');
	if (!params.slug && legacyCategory) {
		const target = categories.find(
			(category) =>
				category.id === legacyCategory ||
				category.slug.toLocaleLowerCase('en') === legacyCategory.toLocaleLowerCase('en')
		);
		if (target) throw redirect(301, catalogPath(target, { q, sort, page }));
	}

	let category = null;
	if (params.slug) {
		category =
			findCategoryBySlug(categories, params.slug) ??
			categories.find((item) => ukSlug(item.name) === params.slug) ??
			null;
		if (!category) throw error(404, 'Категорію не знайдено');
		if (category.slug !== params.slug) {
			throw redirect(301, catalogPath(category, { q, sort, page }));
		}
	}

	const query = new URLSearchParams({
		page: String(page),
		limit: String(CATALOG_PAGE_SIZE),
		sort
	});
	if (category) query.set('categoryId', category.id);
	if (q) query.set('q', q);

	const productsRes = await apiFetch(event, `/products?${query}`);

	if (!productsRes.ok) {
		throw error(502, 'Не вдалося завантажити каталог');
	}

	const products = (await productsRes.json()) as ProductList;

	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { products, categories, category, q, sort };
};

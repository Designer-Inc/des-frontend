import { error } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import type { Category, ProductList } from '#lib/catalog';
import type { HolidayConfig } from '#lib/holiday';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const [productsRes, categoriesRes, configRes] = await Promise.all([
		apiFetch(event, '/products?limit=8&sort=newest'),
		apiFetch(event, '/categories'),
		apiFetch(event, '/config').catch(() => null)
	]);

	if (!productsRes.ok) {
		throw error(502, 'Не вдалося завантажити каталог');
	}

	const products = (await productsRes.json()) as ProductList;
	const categories = categoriesRes.ok
		? ((await categoriesRes.json()) as { items: Category[] }).items
		: [];

	// Missing or failing config falls back to defaults in #lib/holiday.
	const holiday = configRes?.ok
		? (((await configRes.json().catch(() => ({}))) as { holiday?: HolidayConfig }).holiday ?? null)
		: null;

	event.setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { products, categories, holiday };
};

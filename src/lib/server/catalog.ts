import { error, type RequestEvent } from '@sveltejs/kit';
import { apiFetch } from './api';
import type { Category, Product, ProductList } from '#lib/catalog';

export async function loadCategories(event: RequestEvent): Promise<Category[]> {
	const response = await apiFetch(event, '/categories');
	return response.ok ? ((await response.json()) as { items: Category[] }).items : [];
}

export async function loadProductById(
	event: RequestEvent,
	id: string
): Promise<Product | null> {
	const response = await apiFetch(event, `/products/${encodeURIComponent(id)}`);

	if (response.status === 404) return null;
	if (!response.ok) throw error(502, 'Не вдалося завантажити товар');

	return (await response.json()) as Product;
}

// shortcut: the public API resolves products by UUID only, so scan the active
// catalog; switch to a slug lookup once the contract exposes one.
export async function loadProductBySlug(
	event: RequestEvent,
	slug: string
): Promise<Product | null> {
	const target = slug.toLocaleLowerCase('en');

	for (let page = 1; page <= 20; page++) {
		const response = await apiFetch(event, `/products?page=${page}&limit=100`);
		if (!response.ok) throw error(502, 'Не вдалося завантажити товар');

		const list = (await response.json()) as ProductList;
		const match = list.items.find(
			(product) => product.slug.toLocaleLowerCase('en') === target
		);
		if (match) return loadProductById(event, match.id);
		if (!list.hasMore) break;
	}

	return null;
}

export function findCategoryBySlug(categories: Category[], slug: string): Category | undefined {
	const target = slug.toLocaleLowerCase('en');
	return categories.find((category) => category.slug.toLocaleLowerCase('en') === target);
}

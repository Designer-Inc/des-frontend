import { error, redirect } from '@sveltejs/kit';
import { productPath } from '#lib/catalog';
import { loadProductById, loadProductBySlug } from '#lib/server/catalog';
import type { PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async (event) => {
	const { slug } = event.params;

	// Old UUID links redirect to the slug URL.
	if (UUID.test(slug)) {
		const product = await loadProductById(event, slug);
		if (!product) throw error(404, 'Товар не знайдено');
		throw redirect(301, productPath(product));
	}

	const product = await loadProductBySlug(event, slug);
	if (!product) throw error(404, 'Товар не знайдено');
	if (product.slug !== slug) throw redirect(301, productPath(product));

	event.setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { product };
};

import { error, redirect } from '@sveltejs/kit';
import { productPath } from '#lib/catalog';
import type { DesignList } from '#lib/designs';
import type { HolidayDiscount } from '#lib/holiday-discount';
import { apiFetch } from '#lib/server/api';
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

	const [designsRes, configRes] = await Promise.all([
		apiFetch(event, `/designs?productId=${encodeURIComponent(product.id)}&limit=6&sort=popular`),
		apiFetch(event, '/config').catch(() => null)
	]);
	const designs = designsRes.ok
		? ((await designsRes.json()) as DesignList)
		: { items: [], page: 1, limit: 6, total: 0, hasMore: false };

	const holidayDiscount = configRes?.ok
		? ((await configRes.json().catch(() => ({}))) as { holiday?: { discount?: HolidayDiscount | null } })
				.holiday?.discount ?? null
		: null;

	return { product, designs, holidayDiscount };
};

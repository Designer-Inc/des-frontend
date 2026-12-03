import { error } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import type { Product } from '#lib/catalog';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const response = await apiFetch(event, `/products/${encodeURIComponent(event.params.id)}`);

	if (response.status === 404) {
		throw error(404, 'Товар не знайдено');
	}

	if (!response.ok) {
		throw error(502, 'Не вдалося завантажити товар');
	}

	event.setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });

	return { product: (await response.json()) as Product };
};

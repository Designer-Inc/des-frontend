import { error } from '@sveltejs/kit';
import { apiFetch } from '#lib/server/api';
import type { DesignList } from '#lib/designs';
import type { PageServerLoad } from './$types';

const SORTS = ['newest', 'popular'] as const;
const PAGE_SIZE = 12;

export const load: PageServerLoad = async (event) => {
	const { url, setHeaders } = event;
	const pageParam = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const productId = url.searchParams.get('productId') ?? '';
	const sortParam = url.searchParams.get('sort') ?? 'newest';
	const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam : 'newest';

	const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort });
	if (q) query.set('q', q);
	if (productId) query.set('productId', productId);

	const response = await apiFetch(event, `/designs?${query}`);
	if (!response.ok) throw error(502, 'Не вдалося завантажити дизайни');

	const designs = (await response.json()) as DesignList;
	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=300' });
	return { designs, q, sort, productId };
};

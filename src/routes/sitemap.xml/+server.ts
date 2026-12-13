import { categoryPath, productPath, type ProductList } from '#lib/catalog';
import { designPath, type DesignList } from '#lib/designs';
import { apiFetch } from '#lib/server/api';
import { loadCategories } from '#lib/server/catalog';
import { buildSitemap, type SitemapEntry } from '#lib/sitemap';
import type { RequestEvent, RequestHandler } from './$types';

const PAGE_LIMIT = 100;
const MAX_PAGES = 10;

async function collect<T>(
	event: RequestEvent,
	path: string,
	map: (item: T) => SitemapEntry
): Promise<SitemapEntry[]> {
	const entries: SitemapEntry[] = [];
	for (let page = 1; page <= MAX_PAGES; page++) {
		const separator = path.includes('?') ? '&' : '?';
		const response = await apiFetch(event, `${path}${separator}page=${page}&limit=${PAGE_LIMIT}`);
		if (!response.ok) break;
		const list = (await response.json()) as { items: T[]; hasMore: boolean };
		entries.push(...list.items.map(map));
		if (!list.hasMore) break;
	}
	return entries;
}

export const GET: RequestHandler = async (event) => {
	const entries: SitemapEntry[] = [{ path: '/' }, { path: '/catalog' }, { path: '/designs' }];

	// A failing API still yields the static pages instead of an error.
	try {
		const [categories, products, designs] = await Promise.all([
			loadCategories(event),
			collect<ProductList['items'][number]>(event, '/products', (product) => ({
				path: productPath(product)
			})),
			collect<DesignList['items'][number]>(event, '/designs?sort=newest', (design) => ({
				path: designPath(design),
				lastmod: design.updatedAt
			}))
		]);
		entries.push(
			...categories.filter((category) => category.isActive).map((category) => ({ path: categoryPath(category) })),
			...products,
			...designs
		);
	} catch {
		// Keep the minimal sitemap.
	}

	return new Response(buildSitemap(event.url.origin, entries), {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600, s-maxage=3600'
		}
	});
};

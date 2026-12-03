import type { PageServerLoad } from "./$types";
import { apiFetch } from "#lib/server/api";
import type { Category, ProductList } from "#lib/types";

const SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;
export type Sort = (typeof SORTS)[number];

const PAGE_SIZE = 12;

export const load: PageServerLoad = async (event) => {
	const { url } = event;

	const sortParam = url.searchParams.get("sort") as Sort | null;
	const sort: Sort = sortParam && SORTS.includes(sortParam) ? sortParam : "newest";
	const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
	const categoryId = url.searchParams.get("categoryId") ?? "";

	const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort });
	if (categoryId) {
		query.set("categoryId", categoryId);
	}

	const [productsResponse, categoriesResponse] = await Promise.all([
		apiFetch(event, `/products?${query.toString()}`),
		apiFetch(event, "/categories")
	]);

	if (!productsResponse.ok || !categoriesResponse.ok) {
		return { products: null, categories: [], sort, page, categoryId };
	}

	const products = (await productsResponse.json()) as ProductList;
	const categories = ((await categoriesResponse.json()) as { items: Category[] }).items;

	return { products, categories, sort, page, categoryId };
};

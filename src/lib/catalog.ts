// Types mirror des-docs/openapi.yaml (Category, ProductSummary, Product, ProductList).
import type { DiscountTier } from './holiday-discount';

export interface Category {
	id: string;
	name: string;
	slug: string;
	description?: string | null;
	position: number;
	isActive: boolean;
}

export interface ProductSummary {
	id: string;
	name: string;
	slug: string;
	category?: Category;
	basePriceMinor: number;
	currency: string;
	coverImageUrl?: string | null;
	productionMethod?: 'dtg' | 'dtf' | 'sublimation';
	fabricType?: string | null;
	isActive: boolean;
}

export interface ProductImage {
	id: string;
	url: string;
	alt?: string;
	position: number;
}

export interface ProductVariant {
	id: string;
	sku: string;
	colorName: string;
	colorHex: string;
	size: string;
	priceDeltaMinor: number;
	stockQuantity: number;
	mockupUrl?: string | null;
	isActive: boolean;
}

/** Geometry per ADR-0004: offsets from the mockup's top-left corner, mockupPx = mm * mockupPxPerMm. */
export interface PrintArea {
	id: string;
	name: string;
	widthMm: number;
	heightMm: number;
	offsetXMm: number;
	offsetYMm: number;
	mockupPxPerMm: number;
	minDpi: number;
}

export interface Product extends ProductSummary {
	description: string | null;
	isCustomizable: boolean;
	images: ProductImage[];
	variants: ProductVariant[];
	printAreas: PrintArea[];
	/** Optional: older backends do not send tiers or their endsAt. */
	discountTiers?: DiscountTier[];
}

export interface ProductList {
	items: ProductSummary[];
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export const CATALOG_PAGE_SIZE = 12;

const TRANSLITERATION: Record<string, string> = {
	а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh',
	з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n',
	о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
	ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia'
};

/** Ukrainian name → lowercase latin slug, e.g. "Посуд" → "posud". */
export function ukSlug(value: string): string {
	return [...value.toLocaleLowerCase('uk')]
		.map((char) => TRANSLITERATION[char] ?? char)
		.join('')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function productPath(product: Pick<ProductSummary, 'slug'>): string {
	return `/product/${encodeURIComponent(product.slug)}`;
}

export function categoryPath(category: Pick<Category, 'slug'>): string {
	return `/catalog/${encodeURIComponent(category.slug)}`;
}

export function catalogPath(
	category: Pick<Category, 'slug'> | null,
	params: { q?: string; sort?: string; page?: number } = {}
): string {
	const path = category ? categoryPath(category) : '/catalog';
	const search = new URLSearchParams();
	if (params.q) search.set('q', params.q);
	if (params.sort && params.sort !== 'newest') search.set('sort', params.sort);
	if (params.page && params.page > 1) search.set('page', String(params.page));
	const query = search.toString();
	return query ? `${path}?${query}` : path;
}

export function formatPrice(minor: number, currency: string): string {
	return new Intl.NumberFormat('uk-UA', {
		style: 'currency',
		currency,
		maximumFractionDigits: minor % 100 === 0 ? 0 : 2
	}).format(minor / 100);
}

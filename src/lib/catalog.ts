// Types mirror des-docs/openapi.yaml (Category, ProductSummary, Product, ProductList).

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
}

export interface ProductList {
	items: ProductSummary[];
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export const CATALOG_PAGE_SIZE = 12;

export function formatPrice(minor: number, currency: string): string {
	return new Intl.NumberFormat('uk-UA', {
		style: 'currency',
		currency,
		maximumFractionDigits: minor % 100 === 0 ? 0 : 2
	}).format(minor / 100);
}

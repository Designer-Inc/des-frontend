export interface Category {
	id: string;
	name: string;
	slug: string;
	description: string | null;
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
	coverImageUrl: string | null;
	productionMethod: "dtg" | "dtf" | "sublimation";
	fabricType: string | null;
	isActive: boolean;
}

export interface PageMeta {
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export interface ProductList extends PageMeta {
	items: ProductSummary[];
}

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

export interface ProductDetail extends ProductSummary {
	description: string | null;
	isCustomizable: boolean;
	images: Array<{ id: string; url: string; alt: string | null; position: number }>;
	variants: Array<{
		id: string;
		sku: string;
		colorName: string;
		colorHex: string;
		size: string;
		priceDeltaMinor: number;
		stockQuantity: number;
		mockupUrl: string | null;
		isActive: boolean;
	}>;
	printAreas: PrintArea[];
	discountTiers: Array<{
		id: string;
		minQuantity: number;
		discountPercent: number;
		isActive: boolean;
	}>;
}

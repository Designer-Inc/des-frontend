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

import type { ProductVariant } from '#lib/catalog';

export interface ColorOption {
	name: string;
	hex: string;
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];

function sizeRank(size: string): number {
	const index = SIZE_ORDER.indexOf(size.toUpperCase());
	return index === -1 ? SIZE_ORDER.length : index;
}

/** Disabled variants are not shown at all (PRODUCT_SPEC: availability rules). */
export function activeVariants(variants: ProductVariant[]): ProductVariant[] {
	return variants.filter((variant) => variant.isActive);
}

export function colorOptions(variants: ProductVariant[]): ColorOption[] {
	const seen = new Map<string, ColorOption>();
	for (const variant of variants) {
		if (!seen.has(variant.colorName)) {
			seen.set(variant.colorName, { name: variant.colorName, hex: variant.colorHex });
		}
	}
	return [...seen.values()];
}

export function sizesForColor(variants: ProductVariant[], colorName: string): ProductVariant[] {
	return variants
		.filter((variant) => variant.colorName === colorName)
		.sort((a, b) => sizeRank(a.size) - sizeRank(b.size) || a.size.localeCompare(b.size));
}

export function isInStock(variant: ProductVariant): boolean {
	return variant.stockQuantity > 0;
}

/** First in-stock variant, falling back to the first active one. */
export function defaultVariant(variants: ProductVariant[]): ProductVariant | undefined {
	return variants.find(isInStock) ?? variants[0];
}

import type { ProductSummary } from './catalog';

// Demo product art from the Design frame. The contract has no image rows yet,
// so the UI falls back to local mockups instead of empty grey boxes.
const ART_BY_SLUG: Record<string, string> = {
	'classic-tshirt': '/mockups/dead-inside.png',
	'classic-hoodie': '/mockups/hoodie.svg',
	'classic-mug': '/mockups/mug.svg',
	'art-poster': '/mockups/poster.svg',
	'eco-bag': '/mockups/bag.svg'
};

const TSHIRT_ART = [
	'/mockups/dead-inside.png',
	'/mockups/hip-hop.png',
	'/mockups/fire-horse.png',
	'/mockups/merry-christmas.png'
];

export function productArt(product: Pick<ProductSummary, 'slug' | 'name'>): string {
	const known = ART_BY_SLUG[product.slug];
	if (known) return known;

	const hash = [...product.slug || product.name].reduce(
		(sum, char) => sum + char.charCodeAt(0),
		0
	);
	return TSHIRT_ART[hash % TSHIRT_ART.length];
}

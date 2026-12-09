import type { ProductSummary } from './catalog';

// Demo product art from the Design frame. The contract has no image rows yet,
// so the UI falls back to local mockups instead of empty grey boxes.
const ART_BY_SLUG: Record<string, string> = {
	'classic-tshirt': '/mockups/tshirt.png',
	'classic-hoodie': '/mockups/hoodie.png',
	'classic-mug': '/mockups/mug.png',
	'art-poster': '/mockups/poster.png',
	'eco-bag': '/mockups/bag.png',
	'oversize-hoodie': '/mockups/hoodie-zip-black.png',
	'enamel-mug': '/mockups/mug-enamel.png',
	'poster-a2': '/mockups/poster-frame.png',
	'canvas-tote': '/mockups/tote-long.png',
	'heavy-tshirt': '/mockups/tshirt-heavy.png'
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

const VARIANT_ART: Record<string, Record<string, string>> = {
	'classic-tshirt': { White: '/mockups/tshirt-white.png' },
	'heavy-tshirt': { White: '/mockups/tshirt-heavy-white.png' },
	'classic-hoodie': { Grey: '/mockups/hoodie-grey.png' },
	'oversize-hoodie': { Grey: '/mockups/hoodie-zip.png' },
	'classic-mug': { Black: '/mockups/mug-black.png' },
	'enamel-mug': { Black: '/mockups/mug-enamel-black.png' },
	'eco-bag': { Black: '/mockups/bag-black.png' },
	'canvas-tote': { Black: '/mockups/tote-long-black.png' }
};

export function variantArt(
	product: Pick<ProductSummary, 'slug' | 'name'>,
	colorName: string
): string {
	return VARIANT_ART[product.slug]?.[colorName] ?? productArt(product);
}

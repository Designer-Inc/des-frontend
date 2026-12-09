import { error } from '@sveltejs/kit';
import type { Product } from '#lib/catalog';
import { activeVariants, defaultVariant } from '#lib/variants';
import type { PageLoad } from './$types';

// Editor is client-only (ADR-0006): Fabric.js must not reach the SSR bundle.
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, url }) => {
	const response = await fetch(`/api/products/${encodeURIComponent(params.productId)}`);

	if (response.status === 404) throw error(404, 'Товар не знайдено');
	if (!response.ok) throw error(502, 'Не вдалося завантажити товар');

	const product = (await response.json()) as Product;
	if (!product.isCustomizable) throw error(404, 'Цей товар не можна кастомізувати');

	const variants = activeVariants(product.variants);
	const variantId = url.searchParams.get('variant');
	const variant = variants.find((v) => v.id === variantId) ?? defaultVariant(variants);

	return { product, variant, printArea: product.printAreas[0] ?? null, designId: url.searchParams.get('design') };
};

import type { DeliveryEstimate } from './holiday';

// Cart lives on the client (PRODUCT_SPEC 2.4). The backend quote is authoritative.

/** Список імен для персоналізації тиражу (FR-30), прикріплений до рядка кошика. */
export interface ItemPersonalization {
	listId: string;
	fileName: string;
	rowCount: number;
	textElementId?: string | null;
	/** Кількість до прикріплення списку: відновлюється, коли список знімають. */
	previousQuantity?: number;
}

export interface CartItem {
	productId: string;
	variantId: string;
	designId?: string | null;
	quantity: number;
	isSample?: boolean;
	productName: string;
	variantName: string;
	unitPriceMinor: number;
	currency: string;
	imageUrl?: string | null;
	personalization?: ItemPersonalization | null;
}

export const MAX_QUANTITY = 500;
export const CART_STORAGE_KEY = 'designer.cart.v1';

export function normalizeQuantity(quantity: number): number {
	const value = Number.isFinite(quantity) ? Math.trunc(quantity) : 1;
	return Math.min(MAX_QUANTITY, Math.max(1, value));
}

export function cartKey(
	item: Pick<CartItem, 'productId' | 'variantId' | 'designId' | 'isSample'>
): string {
	return `${item.productId}:${item.variantId}:${item.designId ?? ''}${item.isSample ? ':sample' : ''}`;
}

/** Тіло рядка для `/cart/quote` і `/orders`: персоналізація йде лише разом зі списком. */
export function cartItemPayload(item: CartItem) {
	return {
		productId: item.productId,
		variantId: item.variantId,
		designId: item.designId ?? undefined,
		quantity: item.quantity,
		isSample: item.isSample ?? false,
		...(item.personalization
			? {
					personalizationListId: item.personalization.listId,
					personalizationTextElementId: item.personalization.textElementId ?? undefined
				}
			: {})
	};
}

/** Підпис вмісту кошика: змінюється разом з кількістю чи персоналізацією, тож ціна перераховується. */
export function cartSignature(items: CartItem[]): string {
	return items
		.map(
			(item) =>
				`${cartKey(item)}=${item.quantity}:${item.personalization?.listId ?? ''}:${item.personalization?.textElementId ?? ''}`
		)
		.join('|');
}

/** Прикріплює або знімає список імен, тримаючи кількість рівною кількості імен. */
export function withPersonalization(item: CartItem, value: ItemPersonalization | null): CartItem {
	if (value) {
		const previousQuantity = item.personalization?.previousQuantity ?? item.quantity;
		return {
			...item,
			personalization: { ...value, previousQuantity },
			quantity: normalizeQuantity(value.rowCount)
		};
	}
	return {
		...item,
		personalization: null,
		quantity: normalizeQuantity(item.personalization?.previousQuantity ?? item.quantity)
	};
}

export function cartCount(items: CartItem[]): number {
	return items.reduce((sum, item) => sum + item.quantity, 0);
}

function isCartItem(value: unknown): value is CartItem {
	if (!value || typeof value !== 'object') return false;
	const item = value as Partial<CartItem>;
	return (
		typeof item.productId === 'string' &&
		typeof item.variantId === 'string' &&
		typeof item.productName === 'string' &&
		typeof item.variantName === 'string' &&
		typeof item.unitPriceMinor === 'number' &&
		typeof item.currency === 'string' &&
		typeof item.quantity === 'number'
	);
}

export function parseCart(raw: string | null): CartItem[] {
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter(isCartItem)
			.map((item) => ({ ...item, quantity: normalizeQuantity(item.quantity) }));
	} catch {
		return [];
	}
}

export interface CartWarning {
	code:
		| 'DPI_WARNING'
		| 'DPI_TOO_LOW'
		| 'OUT_OF_STOCK'
		| 'PERSONALIZATION_MISMATCH'
		| 'DESIGN_UNAVAILABLE'
		| 'DESIGN_NOT_ORDERABLE';
	message: string;
	position?: number;
}

export interface CartLineQuote {
	position: number;
	productId: string;
	variantId: string;
	designId?: string | null;
	quantity: number;
	unitPriceMinor: number;
	discountPercent: number;
	lineSubtotalMinor: number;
	lineDiscountMinor: number;
	lineTotalMinor: number;
	isSample: boolean;
	stockAvailable: boolean;
	warnings: CartWarning[];
}

/** Delivery estimate fields are present only on newer backends. */
export interface CartQuote extends DeliveryEstimate {
	currency: string;
	lines: CartLineQuote[];
	subtotalMinor: number;
	discountMinor: number;
	/** ISO end of a time-boxed (holiday) discount applied to this quote; absent on older backends. */
	discountEndsAt?: string | null;
	deliveryMinor: number;
	totalMinor: number;
	warnings: CartWarning[];
}

export const BLOCKING_WARNINGS = [
	'DPI_TOO_LOW',
	'OUT_OF_STOCK',
	'DESIGN_NOT_ORDERABLE',
	'DESIGN_UNAVAILABLE',
	'PERSONALIZATION_MISMATCH'
];

import { describe, expect, it } from 'bun:test';
import { cartCount, cartKey, normalizeQuantity, parseCart, type CartItem } from './cart';

const item: CartItem = {
	productId: 'd0000000-0000-0000-0000-000000000001',
	variantId: '44444444-4444-4444-4444-444444444444',
	quantity: 2,
	productName: 'Classic T-shirt',
	variantName: 'Black / M',
	unitPriceMinor: 55000,
	currency: 'UAH'
};

describe('cart storage helpers', () => {
	it('keeps quantities inside 1...500', () => {
		expect(normalizeQuantity(0)).toBe(1);
		expect(normalizeQuantity(-3)).toBe(1);
		expect(normalizeQuantity(2.9)).toBe(2);
		expect(normalizeQuantity(999)).toBe(500);
	});

	it('ignores broken localStorage data', () => {
		expect(parseCart(null)).toEqual([]);
		expect(parseCart('not json')).toEqual([]);
		expect(parseCart('{"items":[]}')).toEqual([]);
	});

	it('keeps valid items and fixes their quantity', () => {
		expect(parseCart(JSON.stringify([{ ...item, quantity: 0 }]))).toEqual([
			{ ...item, quantity: 1 }
		]);
	});

	it('uses design in the cart key', () => {
		expect(cartKey(item)).toBe(`${item.productId}:${item.variantId}:`);
		expect(cartKey({ ...item, designId: 'f0000000-0000-0000-0000-000000000001' })).toContain(
			'f0000000-0000-0000-0000-000000000001'
		);
		expect(cartCount([item, { ...item, quantity: 3 }])).toBe(5);
	});
});

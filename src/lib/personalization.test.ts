import { describe, expect, test } from 'bun:test';
import { cartItemPayload, cartSignature, type CartItem } from './cart';
import { textElementsOf } from './personalization';

const item: CartItem = {
	productId: 'p',
	variantId: 'v',
	designId: 'd',
	quantity: 3,
	productName: 'Футболка',
	variantName: 'M',
	unitPriceMinor: 100,
	currency: 'UAH'
};

describe('textElementsOf', () => {
	test('keeps only textboxes with an id and shortens the label', () => {
		const result = textElementsOf({
			objects: [
				{ type: 'Image' },
				{ type: 'Textbox', id: 'txt-1', text: 'Ваш текст' },
				{ type: 'textbox', text: 'без id' },
				{ type: 'textbox', id: 'txt-2', text: 'а'.repeat(40) },
				{ type: 'textbox', id: 'txt-3', text: '  ' }
			]
		});
		expect(result.map((r) => r.id)).toEqual(['txt-1', 'txt-2', 'txt-3']);
		expect(result[0]?.label).toBe('«Ваш текст»');
		expect(result[1]?.label).toBe(`«${'а'.repeat(30)}…»`);
		expect(result[2]?.label).toBe('txt-3');
	});

	test('handles missing canvas', () => {
		expect(textElementsOf(null)).toEqual([]);
		expect(textElementsOf({})).toEqual([]);
	});
});

describe('cart personalization', () => {
	test('payload has no personalization fields without a list', () => {
		expect(cartItemPayload(item)).toEqual({
			productId: 'p',
			variantId: 'v',
			designId: 'd',
			quantity: 3,
			isSample: false
		});
	});

	test('payload carries list and element', () => {
		const payload = cartItemPayload({
			...item,
			personalization: { listId: 'l1', fileName: 'x.csv', rowCount: 3, textElementId: 'txt-1' }
		});
		expect(payload.personalizationListId).toBe('l1');
		expect(payload.personalizationTextElementId).toBe('txt-1');
	});

	test('signature changes when a list is attached', () => {
		const plain = cartSignature([item]);
		const withList = cartSignature([
			{ ...item, personalization: { listId: 'l1', fileName: 'x', rowCount: 3 } }
		]);
		expect(plain).not.toBe(withList);
	});
});

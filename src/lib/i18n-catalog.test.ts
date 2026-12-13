import { describe, expect, it } from 'bun:test';
import {
	colorName,
	localizeVariantName,
	printAreaName,
	productName,
	sizeName,
	variantLabel
} from './i18n-catalog';

describe('productName', () => {
	it('prefers the slug mapping', () => {
		expect(productName({ slug: 'oversize-hoodie', name: 'Oversize Hoodie' })).toBe('Худі оверсайз');
		expect(productName({ slug: 'poster-a2', name: 'Poster A2' })).toBe('Постер A2');
	});

	it('falls back to the English name when there is no slug', () => {
		expect(productName({ name: 'Enamel Mug' })).toBe('Емальована чашка');
		expect(productName({ name: 'classic  t-shirt' })).toBe('Класична футболка');
	});

	it('keeps unknown names from the API', () => {
		expect(productName({ slug: 'new-thing', name: 'Світшот' })).toBe('Світшот');
	});
});

describe('colorName', () => {
	it('translates known colours case-insensitively', () => {
		expect(colorName('Black')).toBe('Чорний');
		expect(colorName('white')).toBe('Білий');
		expect(colorName('Grey')).toBe('Сірий');
		expect(colorName('Gray')).toBe('Сірий');
		expect(colorName('Natural')).toBe('Натуральний');
	});

	it('returns unknown colours unchanged', () => {
		expect(colorName('Ultramarine')).toBe('Ultramarine');
		expect(colorName('Чорний')).toBe('Чорний');
	});
});

describe('printAreaName', () => {
	it('maps raw keys', () => {
		expect(printAreaName('front')).toBe('Спереду');
		expect(printAreaName('back')).toBe('Ззаду');
		expect(printAreaName('wrap')).toBe('Навколо');
		expect(printAreaName('full')).toBe('Уся площа');
	});

	it('handles sleeve variants', () => {
		expect(printAreaName('left_sleeve')).toBe('Лівий рукав');
		expect(printAreaName('Right sleeve')).toBe('Правий рукав');
		expect(printAreaName('sleeve-long')).toBe('Рукав');
	});

	it('keeps custom names', () => {
		expect(printAreaName('Логотип на спині')).toBe('Логотип на спині');
	});
});

describe('sizes and variant labels', () => {
	it('translates non-letter sizes', () => {
		expect(sizeName('330 ml')).toBe('330 мл');
		expect(sizeName('One size')).toBe('Універсальний');
		expect(sizeName('XL')).toBe('XL');
		expect(sizeName('A2')).toBe('A2');
	});

	it('builds and localizes "colour / size" labels', () => {
		expect(variantLabel({ colorName: 'Black', size: 'M' })).toBe('Чорний / M');
		expect(localizeVariantName('White / 350 ml')).toBe('Білий / 350 мл');
		expect(localizeVariantName('Black / M · зразок')).toBe('Чорний / M · зразок');
		expect(localizeVariantName('Чорний / M')).toBe('Чорний / M');
		expect(localizeVariantName('custom')).toBe('custom');
	});
});

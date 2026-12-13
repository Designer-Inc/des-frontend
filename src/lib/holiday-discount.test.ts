import { describe, expect, it } from 'bun:test';
import { discountBadge, productDiscountBadge, quoteDiscountBadge } from './holiday-discount';

const now = new Date('2026-12-13T10:00:00Z');
const endsAt = '2027-01-07T21:59:59Z';

describe('discountBadge', () => {
	it('formats percent and the Kyiv end date', () => {
		expect(discountBadge(10, endsAt, now)).toBe('Новорічна знижка −10% до 07.01');
	});

	it('hides missing, zero or expired discounts', () => {
		expect(discountBadge(10, null, now)).toBeNull();
		expect(discountBadge(0, endsAt, now)).toBeNull();
		expect(discountBadge(10, '2026-12-01T00:00:00Z', now)).toBeNull();
		expect(discountBadge(10, 'soon', now)).toBeNull();
	});
});

describe('productDiscountBadge', () => {
	it('prefers the global holiday discount', () => {
		expect(productDiscountBadge({ percent: 10, endsAt }, [], now)).toBe(
			'Новорічна знижка −10% до 07.01'
		);
	});

	it('falls back to a time-boxed single-item tier', () => {
		const tiers = [
			{ id: 'a', minQuantity: 10, discountPercent: 5, isActive: true, endsAt },
			{ id: 'b', minQuantity: 1, discountPercent: 15, isActive: true, endsAt }
		];
		expect(productDiscountBadge(null, tiers, now)).toBe('Новорічна знижка −15% до 07.01');
	});

	it('shows nothing for older data without endsAt', () => {
		expect(
			productDiscountBadge(undefined, [{ id: 'a', minQuantity: 1, discountPercent: 5, isActive: true }], now)
		).toBeNull();
	});
});

describe('quoteDiscountBadge', () => {
	it('uses the smallest line discount as the holiday share', () => {
		const quote = {
			discountEndsAt: endsAt,
			lines: [{ discountPercent: 15 }, { discountPercent: 10 }, { discountPercent: 0 }]
		};
		expect(quoteDiscountBadge(quote, now)).toBe('Новорічна знижка −10% до 07.01');
	});

	it('is hidden without discountEndsAt', () => {
		expect(quoteDiscountBadge({ lines: [{ discountPercent: 10 }] }, now)).toBeNull();
		expect(quoteDiscountBadge(null, now)).toBeNull();
	});
});

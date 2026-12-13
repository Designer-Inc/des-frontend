import { describe, expect, it } from 'bun:test';
import {
	dayMonth,
	deliveryEstimateText,
	formatCountdown,
	isDeadlineOpen,
	resolveDeadline
} from './holiday';

const dec13 = new Date('2026-12-13T10:00:00Z');

describe('resolveDeadline', () => {
	it('uses the backend value', () => {
		expect(resolveDeadline({ newYearOrderDeadline: '2026-12-24' }, dec13)).toBe('2026-12-24');
	});

	it('treats null as no deadline', () => {
		expect(resolveDeadline({ newYearOrderDeadline: null }, dec13)).toBeNull();
	});

	it('falls back to 26 December only in December when the field is missing', () => {
		expect(resolveDeadline(undefined, dec13)).toBe('2026-12-26');
		expect(resolveDeadline({}, dec13)).toBe('2026-12-26');
		expect(resolveDeadline({}, new Date('2027-01-05T10:00:00Z'))).toBeNull();
	});
});

describe('isDeadlineOpen', () => {
	it('stays open until the end of the day in Kyiv', () => {
		expect(isDeadlineOpen('2026-12-26', new Date('2026-12-26T21:59:00Z'))).toBe(true);
		expect(isDeadlineOpen('2026-12-26', new Date('2026-12-26T22:00:01Z'))).toBe(false);
		expect(isDeadlineOpen(null, dec13)).toBe(false);
	});
});

describe('formatting', () => {
	it('formats day and month', () => {
		expect(dayMonth('2026-12-29')).toBe('29.12');
	});

	it('formats the countdown', () => {
		expect(formatCountdown(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)).toBe('2 дн 03:04:05');
		expect(formatCountdown(59_000)).toBe('00:00:59');
		expect(formatCountdown(-1000)).toBe('00:00:00');
	});
});

describe('deliveryEstimateText', () => {
	it('is hidden without an estimate (older backend)', () => {
		expect(deliveryEstimateText({}, '2026-12-26')).toBeNull();
		expect(deliveryEstimateText(null, '2026-12-26')).toBeNull();
	});

	it('adds the New Year note while there is a deadline', () => {
		expect(
			deliveryEstimateText({ estimatedDeliveryDate: '2026-12-29', arrivesBeforeNewYear: true }, '2026-12-26')
		).toBe('Орієнтовна доставка: 29.12 — встигнемо до Нового року 🎄');
		expect(
			deliveryEstimateText({ estimatedDeliveryDate: '2027-01-02', arrivesBeforeNewYear: false }, '2026-12-26')
		).toBe('Орієнтовна доставка: 02.01 — після Нового року');
	});

	it('shows only the date without a deadline or flag', () => {
		expect(
			deliveryEstimateText({ estimatedDeliveryDate: '2027-01-12', arrivesBeforeNewYear: false }, null)
		).toBe('Орієнтовна доставка: 12.01');
		expect(
			deliveryEstimateText({ estimatedDeliveryDate: '2026-12-20', arrivesBeforeNewYear: null }, '2026-12-26')
		).toBe('Орієнтовна доставка: 20.12');
	});
});

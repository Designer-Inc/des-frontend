import { describe, expect, test } from 'bun:test';
import { earningsByDesign, type EarningItem } from './author';

const item = (over: Partial<EarningItem>): EarningItem => ({
	designId: 'd1',
	designTitle: 'Борщ',
	amountMinor: 1000,
	status: 'accrued',
	createdAt: '2026-12-01T10:00:00Z',
	...over
});

describe('earningsByDesign', () => {
	test('groups by design and splits accrued from paid', () => {
		const rows = earningsByDesign([
			item({ amountMinor: 1000 }),
			item({ amountMinor: 500, status: 'paid' }),
			item({ designId: 'd2', designTitle: 'Кіт', amountMinor: 5000 })
		]);
		expect(rows).toEqual([
			{ designId: 'd2', designTitle: 'Кіт', accruedMinor: 5000, paidMinor: 0, count: 1 },
			{ designId: 'd1', designTitle: 'Борщ', accruedMinor: 1000, paidMinor: 500, count: 2 }
		]);
	});

	test('ignores void records', () => {
		expect(earningsByDesign([item({ status: 'void' })])).toEqual([]);
	});
});

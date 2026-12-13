import { describe, expect, it } from 'bun:test';
import { isFestive, kyivDate, parseFestiveMode } from './season';

describe('parseFestiveMode', () => {
	it('accepts on/off and defaults to auto', () => {
		expect(parseFestiveMode('on')).toBe('on');
		expect(parseFestiveMode(' OFF ')).toBe('off');
		expect(parseFestiveMode('auto')).toBe('auto');
		expect(parseFestiveMode('yes')).toBe('auto');
		expect(parseFestiveMode(undefined)).toBe('auto');
	});
});

describe('isFestive', () => {
	it('covers 1 December to 14 January in Kyiv', () => {
		expect(isFestive(new Date('2026-12-01T12:00:00Z'))).toBe(true);
		expect(isFestive(new Date('2026-12-31T23:30:00Z'))).toBe(true);
		expect(isFestive(new Date('2027-01-14T12:00:00Z'))).toBe(true);
		expect(isFestive(new Date('2027-01-15T12:00:00Z'))).toBe(false);
		expect(isFestive(new Date('2026-11-30T12:00:00Z'))).toBe(false);
		expect(isFestive(new Date('2026-07-01T12:00:00Z'))).toBe(false);
	});

	it('uses Kyiv midnight, not UTC', () => {
		// 30 Nov 22:30 UTC is already 1 Dec 00:30 in Kyiv (UTC+2).
		expect(isFestive(new Date('2026-11-30T22:30:00Z'))).toBe(true);
		// 14 Jan 22:30 UTC is 15 Jan 00:30 in Kyiv.
		expect(isFestive(new Date('2027-01-14T22:30:00Z'))).toBe(false);
	});

	it('lets the override win', () => {
		expect(isFestive(new Date('2026-07-01T12:00:00Z'), 'on')).toBe(true);
		expect(isFestive(new Date('2026-12-24T12:00:00Z'), 'off')).toBe(false);
	});
});

describe('kyivDate', () => {
	it('returns the Kyiv calendar day', () => {
		expect(kyivDate(new Date('2026-12-31T22:30:00Z'))).toEqual({ year: 2027, month: 1, day: 1 });
	});
});

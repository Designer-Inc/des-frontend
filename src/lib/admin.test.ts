import { describe, expect, it } from 'bun:test';
import { actionLabel, fromMinor, toMinor } from './admin';

describe('toMinor', () => {
	it('converts hryvnias to kopecks exactly', () => {
		expect(toMinor('550')).toBe(55000);
		expect(toMinor('549,90')).toBe(54990);
		expect(toMinor('0.1')).toBe(10);
		expect(toMinor(' 1 299.05 ')).toBe(129905);
	});

	it('rejects garbage and more than two decimals', () => {
		expect(toMinor('')).toBeNull();
		expect(toMinor('abc')).toBeNull();
		expect(toMinor('1.234')).toBeNull();
		expect(toMinor('-5')).toBeNull();
	});
});

describe('fromMinor', () => {
	it('formats kopecks for an input field', () => {
		expect(fromMinor(55000)).toBe('550.00');
		expect(fromMinor(5)).toBe('0.05');
		expect(fromMinor(-150)).toBe('-1.50');
	});
});

describe('actionLabel', () => {
	it('falls back to the raw action', () => {
		expect(actionLabel('user.block')).toBe('Блокування');
		expect(actionLabel('something.else')).toBe('something.else');
	});
});

import { describe, expect, it } from 'bun:test';
import { clampFontSize, clampText, contrastText, textLength, TEXT_MAX_LENGTH } from './text';

describe('text length', () => {
	it('cuts text to 100 characters', () => {
		expect(clampText('а'.repeat(150))).toHaveLength(TEXT_MAX_LENGTH);
		expect(clampText('Привіт')).toBe('Привіт');
	});

	it('counts emoji as one character', () => {
		expect(textLength('🙂🙂')).toBe(2);
		expect(textLength(clampText('🙂'.repeat(120)))).toBe(TEXT_MAX_LENGTH);
	});
});

describe('font size', () => {
	it('keeps the size within 8..300', () => {
		expect(clampFontSize(2)).toBe(8);
		expect(clampFontSize(900)).toBe(300);
		expect(clampFontSize(Number.NaN)).toBe(48);
		expect(clampFontSize(47.6)).toBe(48);
	});
});

describe('contrast colour', () => {
	it('uses dark text on light products', () => {
		expect(contrastText('#ffffff')).toBe('#111111');
		expect(contrastText('#e8dcc0')).toBe('#111111');
	});

	it('uses white text on dark products', () => {
		expect(contrastText('#111111')).toBe('#ffffff');
		expect(contrastText('#2255aa')).toBe('#ffffff');
	});

	it('falls back to dark text for unknown colours', () => {
		expect(contrastText(undefined)).toBe('#111111');
		expect(contrastText('red')).toBe('#111111');
	});
});

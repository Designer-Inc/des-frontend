import { describe, expect, it } from 'bun:test';
import { EDITOR_FONTS, fontId, fontWeight, fontsInCanvas, supportsItalic, withFontIds } from './fonts';

describe('font ids', () => {
	it('keeps ids as they are', () => {
		for (const font of EDITOR_FONTS) expect(fontId(font.id)).toBe(font.id);
	});

	it('maps CSS family names from older drafts to ids', () => {
		expect(fontId('Inter')).toBe('inter');
		expect(fontId('PT Serif')).toBe('pt_serif');
		expect(fontId('"Montserrat", sans-serif')).toBe('montserrat');
	});

	it('falls back to Inter for unknown fonts', () => {
		expect(fontId('Comic Sans MS')).toBe('inter');
		expect(fontId(undefined)).toBe('inter');
	});

	it('serves every file from the documented assets path', () => {
		for (const font of EDITOR_FONTS) {
			for (const file of font.files) expect(file.path.startsWith(`/assets/fonts/${font.id}/`)).toBe(true);
		}
	});
});

describe('font styles', () => {
	it('has no italic for Caveat only', () => {
		expect(supportsItalic('caveat')).toBe(false);
		expect(supportsItalic('pt_serif')).toBe(true);
	});

	it('reads Fabric weights', () => {
		expect(fontWeight('bold')).toBe(700);
		expect(fontWeight(700)).toBe(700);
		expect(fontWeight('normal')).toBe(400);
	});
});

describe('canvas fonts', () => {
	const objects = [
		{ type: 'textbox', fontFamily: 'PT Serif' },
		{ type: 'textbox', fontFamily: 'pt_serif' },
		{ type: 'image', fileId: 'f1' }
	];

	it('lists distinct fonts used by text', () => {
		expect(fontsInCanvas(objects)).toEqual(['pt_serif']);
		expect(fontsInCanvas(undefined)).toEqual([]);
	});

	it('rewrites stored families to ids and leaves other objects alone', () => {
		const result = withFontIds(objects);
		expect(result[0].fontFamily).toBe('pt_serif');
		expect(result[2]).toBe(objects[2]);
	});
});

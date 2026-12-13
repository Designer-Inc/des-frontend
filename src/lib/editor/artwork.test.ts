import { describe, expect, it } from 'bun:test';
import { ARTWORK_ERRORS, ARTWORK_MAX_BYTES, checkArtwork, checkDimensions } from './artwork';

describe('artwork file', () => {
	it('accepts files up to 20 MB as the spec says', () => {
		expect(checkArtwork({ name: 'a.png', type: 'image/png', size: 15 * 1024 * 1024 })).toEqual({ ok: true });
		expect(checkArtwork({ name: 'a.png', type: 'image/png', size: ARTWORK_MAX_BYTES + 1 })).toEqual({
			ok: false,
			error: ARTWORK_ERRORS.size
		});
	});

	it('rejects other formats and a mismatched extension', () => {
		expect(checkArtwork({ name: 'a.gif', type: 'image/gif', size: 10 }).ok).toBe(false);
		expect(checkArtwork({ name: 'a.png', type: 'image/jpeg', size: 10 }).ok).toBe(false);
	});

	it('falls back to the extension when the type is empty', () => {
		expect(checkArtwork({ name: 'logo.SVG', type: '', size: 10 })).toEqual({ ok: true });
	});
});

describe('artwork dimensions', () => {
	it('names the real size of a small image', () => {
		const result = checkDimensions(600, 400);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.error).toContain('600×400');
	});

	it('accepts 1000×1000 and reports an undecodable image', () => {
		expect(checkDimensions(1000, 1000)).toEqual({ ok: true });
		expect(checkDimensions(0, 0)).toEqual({ ok: false, error: ARTWORK_ERRORS.decode });
	});
});

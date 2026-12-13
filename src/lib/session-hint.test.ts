import { describe, expect, it } from 'bun:test';
import { hasSessionHint, shouldTryRefresh } from './session-hint';

describe('hasSessionHint', () => {
	it('finds the hint among other cookies', () => {
		expect(hasSessionHint('des_session=1')).toBe(true);
		expect(hasSessionHint('theme=dark; des_session=1; other=x')).toBe(true);
	});

	it('ignores missing, cleared or look-alike cookies', () => {
		expect(hasSessionHint('')).toBe(false);
		expect(hasSessionHint('des_session=')).toBe(false);
		expect(hasSessionHint('des_session=0')).toBe(false);
		expect(hasSessionHint('old_des_session=1')).toBe(false);
	});
});

describe('shouldTryRefresh', () => {
	it('skips the refresh for a guest', () => {
		expect(shouldTryRefresh('theme=dark', false)).toBe(false);
	});

	it('refreshes when the hint cookie is present', () => {
		expect(shouldTryRefresh('des_session=1', false)).toBe(true);
	});

	it('gives sessions from before the hint cookie one attempt', () => {
		expect(shouldTryRefresh('', true)).toBe(true);
	});
});

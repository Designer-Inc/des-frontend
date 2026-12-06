import { describe, expect, it } from 'bun:test';
import { designActions, dpiLevel } from './moderation';

describe('designActions', () => {
	it('allows approve and reject only for designs awaiting moderation', () => {
		expect(designActions('pending_moderation')).toEqual(['approve', 'reject']);
		expect(designActions('published')).toEqual(['hide']);
		expect(designActions('hidden')).toEqual(['restore']);
		expect(designActions('rejected')).toEqual([]);
		expect(designActions('draft')).toEqual([]);
	});
});

describe('dpiLevel', () => {
	it('follows the 72 / 150 DPI thresholds', () => {
		expect(dpiLevel(71)).toBe('low');
		expect(dpiLevel(72)).toBe('warning');
		expect(dpiLevel(149)).toBe('warning');
		expect(dpiLevel(150)).toBe('ok');
	});
});

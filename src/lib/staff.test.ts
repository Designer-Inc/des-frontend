import { describe, expect, it } from 'bun:test';
import { ApiError } from './api';
import { errorText, pageCount, queryString, STAFF_AREAS } from './staff';

describe('queryString', () => {
	it('skips empty values and encodes the rest', () => {
		expect(queryString({ page: 2, q: 'худі', status: '', flag: false, none: null })).toBe(
			'?page=2&q=%D1%85%D1%83%D0%B4%D1%96&flag=false'
		);
		expect(queryString({ a: undefined })).toBe('');
	});
});

describe('pageCount', () => {
	it('is at least 1', () => {
		expect(pageCount({ total: 0, limit: 20 })).toBe(1);
		expect(pageCount({ total: 41, limit: 20 })).toBe(3);
	});
});

describe('errorText', () => {
	it('joins details onto the API message', () => {
		const error = new ApiError(422, {
			message: 'Request validation failed',
			details: [{ field: 'reason', message: 'Вкажіть причину' }]
		});
		expect(errorText(error, 'x')).toBe('Request validation failed: Вкажіть причину');
	});

	it('falls back for unknown errors', () => {
		expect(errorText(new Error('boom'), 'Не вдалося')).toBe('Не вдалося');
	});
});

describe('STAFF_AREAS', () => {
	it('keeps every link under its area prefix', () => {
		for (const link of STAFF_AREAS.admin.links) expect(link.href.startsWith('/admin')).toBe(true);
		for (const link of STAFF_AREAS.moderation.links) {
			expect(link.href.startsWith('/moderation')).toBe(true);
		}
	});
});

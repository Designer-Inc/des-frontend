import { afterEach, describe, expect, it } from 'bun:test';
import { api } from './api';

const originalFetch = globalThis.fetch;

afterEach(() => {
	globalThis.fetch = originalFetch;
});

describe('api', () => {
	it('accepts an empty 202 response', async () => {
		globalThis.fetch = (async () => new Response(null, { status: 202 })) as typeof fetch;

		await expect(api('/users/me', { method: 'DELETE' })).resolves.toBeUndefined();
	});

	it('still parses JSON responses', async () => {
		globalThis.fetch = (async () =>
			new Response(JSON.stringify({ ok: true }), { status: 200 })) as typeof fetch;

		await expect(api<{ ok: boolean }>('/config')).resolves.toEqual({ ok: true });
	});
});

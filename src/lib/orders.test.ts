import { describe, expect, it } from 'bun:test';
import { ADMIN_STATUS_TRANSITIONS } from './orders';

describe('admin status transitions', () => {
	it('keeps the paid transition on the dedicated mark-paid action', () => {
		expect(ADMIN_STATUS_TRANSITIONS.pending_payment).not.toContain('paid');
		expect(ADMIN_STATUS_TRANSITIONS.pending_payment).toContain('cancelled');
	});
});

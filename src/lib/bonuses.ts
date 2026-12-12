import type { PageMeta } from '#lib/staff';

export type BonusStatus = 'accrued' | 'paid' | 'void';

export const BONUS_STATUS_LABELS: Record<BonusStatus, string> = {
	accrued: 'Нараховано',
	paid: 'Виплачено',
	void: 'Скасовано'
};

export interface AdminBonus {
	id: string;
	orderItemId: string;
	amountMinor: number;
	percent: number;
	status: BonusStatus;
	createdAt: string;
	paidAt: string | null;
	author: { id: string; fullName: string; email: string };
	design: { id: string; title: string };
	order: { id: string; orderNumber: string } | null;
}

export interface AdminBonusList extends PageMeta {
	items: AdminBonus[];
}

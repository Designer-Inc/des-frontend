// Кабінет автора (FR-27, FR-35): статистика й винагорода. Типи повторюють AuthorStats і Earnings з openapi.yaml.

export interface AuthorStats {
	designs: number;
	publishedDesigns: number;
	totalViews: number;
	totalOrders: number;
	totalCopies: number;
	accruedMinor: number;
	paidMinor: number;
}

export type EarningStatus = 'accrued' | 'paid' | 'void';

export interface EarningItem {
	designId: string;
	designTitle: string;
	amountMinor: number;
	status: EarningStatus;
	createdAt: string;
}

export interface Earnings {
	currency: string;
	accruedMinor: number;
	paidMinor: number;
	pendingMinor: number;
	items: EarningItem[];
}

export const EARNING_LABELS: Record<EarningStatus, string> = {
	accrued: 'Нараховано',
	paid: 'Виплачено',
	void: 'Скасовано'
};

/** Скільки доходу припадає на дизайн: підсумок за статусами без скасованих. */
export interface DesignEarning {
	designId: string;
	designTitle: string;
	accruedMinor: number;
	paidMinor: number;
	count: number;
}

export function earningsByDesign(items: readonly EarningItem[]): DesignEarning[] {
	const map = new Map<string, DesignEarning>();
	for (const item of items) {
		if (item.status === 'void') continue;
		const row = map.get(item.designId) ?? {
			designId: item.designId,
			designTitle: item.designTitle,
			accruedMinor: 0,
			paidMinor: 0,
			count: 0
		};
		if (item.status === 'paid') row.paidMinor += item.amountMinor;
		else row.accruedMinor += item.amountMinor;
		row.count += 1;
		map.set(item.designId, row);
	}
	return [...map.values()].sort(
		(a, b) => b.accruedMinor + b.paidMinor - (a.accruedMinor + a.paidMinor)
	);
}

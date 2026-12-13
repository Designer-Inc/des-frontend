// Time-boxed holiday discount badge. All fields are optional so older
// backends without endsAt/discountEndsAt simply show no badge.

export interface DiscountTier {
	id: string;
	minQuantity: number;
	discountPercent: number;
	isActive: boolean;
	endsAt?: string | null;
}

export interface HolidayDiscount {
	percent: number;
	endsAt: string;
}

const DAY_MONTH = new Intl.DateTimeFormat('uk-UA', {
	day: '2-digit',
	month: '2-digit',
	timeZone: 'Europe/Kyiv'
});

/** "Новорічна знижка −10% до 07.01", or null when there is nothing active to show. */
export function discountBadge(
	percent: number | null | undefined,
	endsAt: string | null | undefined,
	now: Date
): string | null {
	if (!percent || percent <= 0 || !endsAt) return null;
	const end = new Date(endsAt);
	if (Number.isNaN(end.getTime()) || end.getTime() <= now.getTime()) return null;
	return `Новорічна знижка −${percent}% до ${DAY_MONTH.format(end)}`;
}

/**
 * Product page: the global holiday discount comes from GET /config; a
 * product's own time-boxed tier for single items is the fallback.
 */
export function productDiscountBadge(
	holiday: HolidayDiscount | null | undefined,
	tiers: DiscountTier[] | null | undefined,
	now: Date
): string | null {
	const global = discountBadge(holiday?.percent, holiday?.endsAt, now);
	if (global) return global;
	const tier = (tiers ?? []).find(
		(item) => item.isActive && item.minQuantity <= 1 && item.endsAt
	);
	return tier ? discountBadge(tier.discountPercent, tier.endsAt, now) : null;
}

/**
 * Cart quote: discountEndsAt says a time-boxed discount applied. Line
 * percentages may also include volume tiers, so the smallest one is the
 * holiday share.
 */
export function quoteDiscountBadge(
	quote: { discountEndsAt?: string | null; lines: Array<{ discountPercent: number }> } | null,
	now: Date
): string | null {
	if (!quote?.discountEndsAt) return null;
	const percents = quote.lines.map((line) => line.discountPercent).filter((value) => value > 0);
	if (percents.length === 0) return null;
	return discountBadge(Math.min(...percents), quote.discountEndsAt, now);
}

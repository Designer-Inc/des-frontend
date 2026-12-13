import { kyivDate } from './season';

// GET /config → holiday. Fields are optional so older backends keep working.
export interface HolidayConfig {
	newYearOrderDeadline?: string | null;
	discount?: { percent: number; endsAt: string } | null;
}

export interface DeliveryEstimate {
	estimatedDeliveryDate?: string | null;
	arrivesBeforeNewYear?: boolean | null;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Last day to order for New Year delivery. A backend without the field gets
 * 26 December during December; an explicit null means "no deadline".
 */
export function resolveDeadline(holiday: HolidayConfig | null | undefined, now: Date): string | null {
	const value = holiday?.newYearOrderDeadline;
	if (value === null) return null;
	if (typeof value === 'string' && DAY.test(value)) return value;
	const today = kyivDate(now);
	return today.month === 12 ? `${today.year}-12-26` : null;
}

/** End of the deadline day in Kyiv; December is always UTC+2 there. */
export function deadlineEnd(deadline: string): Date {
	return new Date(`${deadline}T23:59:59.999+02:00`);
}

export function isDeadlineOpen(deadline: string | null, now: Date): deadline is string {
	return deadline !== null && now.getTime() <= deadlineEnd(deadline).getTime();
}

/** "YYYY-MM-DD" → "26.12". */
export function dayMonth(date: string): string {
	const match = DAY.exec(date);
	return match ? `${match[3]}.${match[2]}` : date;
}

function pad(value: number): string {
	return String(value).padStart(2, '0');
}

/** Remaining time as "5 дн 03:04:05"; zero once the moment has passed. */
export function formatCountdown(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const days = Math.floor(total / 86_400);
	const hours = Math.floor((total % 86_400) / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = total % 60;
	const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
	return days > 0 ? `${days} дн ${clock}` : clock;
}

/**
 * Checkout line for the delivery estimate. The New Year part is shown only
 * while the backend reports a deadline: in January arrivesBeforeNewYear
 * refers to the next New Year.
 */
export function deliveryEstimateText(
	estimate: DeliveryEstimate | null | undefined,
	newYearDeadline: string | null
): string | null {
	const date = estimate?.estimatedDeliveryDate;
	if (!date || !DAY.test(date)) return null;
	const base = `Орієнтовна доставка: ${dayMonth(date)}`;
	if (newYearDeadline === null || typeof estimate?.arrivesBeforeNewYear !== 'boolean') return base;
	return estimate.arrivesBeforeNewYear
		? `${base} — встигнемо до Нового року 🎄`
		: `${base} — після Нового року`;
}

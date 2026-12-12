// Спільне для панелей персоналу (модерація й адмінка): навігація, типи списків, підписи.
import { ApiError } from '#lib/api';

export type StaffArea = 'admin' | 'moderation';

export interface StaffLink {
	href: string;
	label: string;
	/** Дозвіл із `session.user.permissions`, без якого пункт не показується. */
	permission: string;
}

export const STAFF_AREAS: Record<StaffArea, { title: string; permission: string; links: StaffLink[] }> = {
	admin: {
		title: 'Адмінка',
		permission: 'admin:orders',
		links: [
			{ href: '/admin', label: 'Дашборд', permission: 'admin:analytics' },
			{ href: '/admin/orders', label: 'Замовлення', permission: 'admin:orders' },
			{ href: '/admin/bonuses', label: 'Винагороди', permission: 'admin:analytics' },
			{ href: '/admin/catalog', label: 'Каталог', permission: 'admin:catalog' },
			{ href: '/admin/print', label: 'Друк', permission: 'admin:orders' },
			{ href: '/admin/users', label: 'Користувачі', permission: 'admin:users' },
			{ href: '/admin/audit', label: 'Журнал дій', permission: 'admin:analytics' }
		]
	},
	moderation: {
		title: 'Модерація',
		permission: 'moderation:review',
		links: [
			{ href: '/moderation/designs', label: 'Дизайни', permission: 'moderation:review' },
			{ href: '/moderation/orders', label: 'Замовлення', permission: 'moderation:review' },
			{ href: '/moderation/reports', label: 'Скарги', permission: 'moderation:review' }
		]
	}
};

export interface PageMeta {
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export type Paged<T> = PageMeta & { items: T[] };

export interface UserSummary {
	id: string;
	fullName: string;
	avatarUrl?: string | null;
}

/** Текст помилки для користувача: повідомлення API або запасний варіант. */
export function errorText(cause: unknown, fallback: string): string {
	if (cause instanceof ApiError) {
		const detail = cause.details?.map((item) => item.message).join('; ');
		return detail ? `${cause.message}: ${detail}` : cause.message;
	}
	return fallback;
}

export function pageCount(meta: Pick<PageMeta, 'total' | 'limit'>): number {
	return Math.max(1, Math.ceil(meta.total / meta.limit));
}

/** Шлях `?a=1&b=2` без порожніх значень. */
export function queryString(params: Record<string, string | number | boolean | null | undefined>): string {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === null || value === undefined || value === '') continue;
		query.set(key, String(value));
	}
	const text = query.toString();
	return text ? `?${text}` : '';
}

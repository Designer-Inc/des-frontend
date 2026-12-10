// Types mirror des-docs/openapi.yaml (AdminStats, AdminUser, AuditLog, PrintQueue*).
import type { User, UserRole } from '#lib/auth';
import type { Paged, UserSummary } from '#lib/staff';

export interface AdminStats {
	ordersToday: number;
	ordersMonth: number;
	revenueMonthMinor: number;
	aovMinor: number;
	pendingModerationDesigns: number;
	pendingModerationOrders: number;
	printJobsQueued: number;
	printJobsFailed: number;
	lowStockVariants: number;
	topProducts: { id: string; name: string; orders: number }[];
	topDesigns: { id: string; title: string; orders: number }[];
}

export interface AdminUser extends User {
	ordersCount?: number;
	designsCount?: number;
	companyProfile?: { companyName: string; legalName: string } | null;
}

export type AdminUserList = Paged<AdminUser>;

export const ROLE_LABELS: Record<UserRole, string> = {
	customer: 'Покупець',
	moderator: 'Модератор',
	admin: 'Адмін',
	super_admin: 'Супер-адмін'
};

export const STATUS_LABELS: Record<string, string> = {
	active: 'Активний',
	pending: 'Очікує підтвердження',
	blocked: 'Заблокований',
	deleted: 'Видалений'
};

export interface AuditLog {
	id: string;
	actor?: UserSummary | null;
	action: string;
	entityType: string;
	entityId?: string | null;
	before?: Record<string, unknown> | null;
	after?: Record<string, unknown> | null;
	createdAt: string;
}

export type AuditLogList = Paged<AuditLog>;

export type PrintJobStatus = 'queued' | 'processing' | 'ready' | 'failed';

export const PRINT_JOB_LABELS: Record<PrintJobStatus, string> = {
	queued: 'У черзі',
	processing: 'Генерується',
	ready: 'Готово',
	failed: 'Помилка'
};

export interface PrintQueueItem {
	orderId: string;
	orderNumber: string;
	orderItemId: string;
	productName: string;
	variantName: string;
	fabricType?: string | null;
	colorName?: string;
	size?: string;
	quantity: number;
	designTitle?: string | null;
	previewUrl?: string | null;
	printJobStatus?: PrintJobStatus;
	readyFiles: number;
	totalFiles: number;
}

export type PrintQueueList = Paged<PrintQueueItem>;

export interface PrintQueueGroup {
	key: string;
	label: string;
	count: number;
	orderItemIds: string[];
}

export type GroupBy = 'fabric' | 'color' | 'size' | 'product';

export const GROUP_BY_LABELS: Record<GroupBy, string> = {
	fabric: 'Тканина',
	color: 'Колір',
	size: 'Розмір',
	product: 'Товар'
};

export interface PrintJob {
	id: string;
	orderId: string;
	status: PrintJobStatus;
	attempts: number;
	lastError?: string | null;
	createdAt: string;
}

/** Дії над журналом читабельними підписами; невідомі показуємо як є. */
export function actionLabel(action: string): string {
	return AUDIT_ACTION_LABELS[action] ?? action;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
	'user.role_change': 'Зміна ролі',
	'user.block': 'Блокування',
	'user.unblock': 'Розблокування',
	'product.create': 'Товар створено',
	'product.replace': 'Товар змінено',
	'product.deactivate': 'Товар деактивовано',
	'variant.update': 'Залишок або ціну варіанта змінено',
	'category.create': 'Категорію створено',
	'category.update': 'Категорію змінено',
	'category.deactivate': 'Категорію деактивовано'
};

/** Гривні з поля вводу → копійки без похибки плаваючої крапки. */
export function toMinor(value: string): number | null {
	const normalized = value.trim().replace(',', '.').replace(/\s+/g, '');
	if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
	const [whole, cents = ''] = normalized.split('.');
	return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
}

export function fromMinor(minor: number): string {
	const sign = minor < 0 ? '-' : '';
	const abs = Math.abs(minor);
	return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

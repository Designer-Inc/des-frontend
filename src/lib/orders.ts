import type { Invoice } from './invoice';
// Types mirror des-docs/openapi.yaml (Order, Payment, Delivery).

export interface DeliveryCity {
	id: string;
	name: string;
	area: string | null;
}

export type DeliveryMethodId = 'branch' | 'parcel_locker' | 'courier';

export interface DeliveryMethod {
	id: DeliveryMethodId;
	name: string;
	priceMinor: number;
	currency: string;
	estimatedDaysMin: number;
	estimatedDaysMax: number;
}

/** Shown until GET /delivery/methods answers (same demo tariffs). */
export const DEFAULT_DELIVERY_METHODS: DeliveryMethod[] = [
	{ id: 'branch', name: 'У відділення', priceMinor: 8000, currency: 'UAH', estimatedDaysMin: 1, estimatedDaysMax: 3 },
	{ id: 'parcel_locker', name: 'У поштомат', priceMinor: 6000, currency: 'UAH', estimatedDaysMin: 1, estimatedDaysMax: 3 },
	{ id: 'courier', name: 'Курʼєром на адресу', priceMinor: 14000, currency: 'UAH', estimatedDaysMin: 1, estimatedDaysMax: 2 }
];

export interface DeliveryWarehouse {
	id: string;
	name: string;
	address: string;
	type: 'branch' | 'parcel_locker';
	cityId: string;
}

export type OrderStatus =
	| 'pending_payment'
	| 'paid'
	| 'on_moderation'
	| 'in_production'
	| 'ready_to_ship'
	| 'shipped'
	| 'delivered'
	| 'cancelled'
	| 'refunded';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
	pending_payment: 'Очікує оплату',
	paid: 'Оплачено',
	on_moderation: 'На модерації',
	in_production: 'Друкується',
	ready_to_ship: 'Готове до відправлення',
	shipped: 'Відправлено',
	delivered: 'Доставлено',
	cancelled: 'Скасовано',
	refunded: 'Повернено'
};

export interface OrderItem {
	id: string;
	position: number;
	productId: string;
	variantId: string;
	designId: string | null;
	designVersionId: string | null;
	productName: string;
	variantName: string;
	unitPriceMinor: number;
	quantity: number;
	discountPercent: number;
	lineSubtotalMinor: number;
	lineDiscountMinor: number;
	lineTotalMinor: number;
	isSample: boolean;
	authorBonusMinor: number;
}

export interface Payment {
	id: string;
	orderId: string;
	provider: string;
	method: string;
	status: 'pending' | 'success' | 'failed' | 'refunded';
	amountMinor: number;
	currency: string;
	paymentUrl: string | null;
	failureReason: string | null;
	paidAt: string | null;
	createdAt: string;
}

export type ShipmentStatus = 'created' | 'in_transit' | 'delivered' | 'returned' | 'cancelled';

export interface Shipment {
	id: string;
	orderId: string;
	provider: string;
	trackingNumber: string;
	status: ShipmentStatus;
	shippedAt: string | null;
	deliveredAt: string | null;
	createdAt: string;
}

export const SHIPMENT_STATUS_LABELS: Record<string, string> = {
	created: 'Створено',
	in_transit: 'У дорозі',
	delivered: 'Доставлено',
	returned: 'Повернено',
	cancelled: 'Скасовано'
};

export interface OrderSummary {
	id: string;
	orderNumber: string;
	status: OrderStatus;
	paymentStatus: string;
	paymentMethod: string;
	totalMinor: number;
	currency: string;
	itemCount: number;
	previewUrl: string | null;
	createdAt: string;
}

export interface Order extends OrderSummary {
	items: OrderItem[];
	customer: { name: string; email: string; phone: string };
	delivery: {
		cityId: string;
		cityName: string;
		warehouseId: string;
		warehouseName: string;
		recipientName: string;
		recipientPhone: string;
	};
	customerNote: string | null;
	cancellationReason: string | null;
	payment: Payment | null;
	invoice: Invoice | null;
	shipment: Shipment | null;
	timeline: Array<{
		fromStatus?: OrderStatus;
		toStatus: OrderStatus;
		at: string;
		note?: string;
	}>;
}

export interface OrderList {
	items: OrderSummary[];
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export interface OrderCreateResponse {
	order: Order;
	payment: Payment | null;
	invoice: Invoice | null;
}

export function formatDate(value: string): string {
	return new Intl.DateTimeFormat('uk-UA', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	}).format(new Date(value));
}

export interface PrintJob {
	id: string;
	orderId: string;
	status: 'queued' | 'processing' | 'ready' | 'failed';
	attempts: number;
	lastError: string | null;
	queuedAt: string;
	startedAt: string | null;
	completedAt: string | null;
	createdAt: string;
}

export interface AdminOrder extends Order {
	user: { id: string; fullName: string; avatarUrl: string | null };
	printJobs: PrintJob[];
}

export interface AdminOrderList extends OrderList {}

export const ADMIN_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
	pending_payment: ['paid', 'cancelled'],
	paid: ['on_moderation', 'in_production', 'refunded'],
	on_moderation: ['in_production', 'refunded'],
	in_production: ['ready_to_ship', 'refunded'],
	ready_to_ship: ['shipped'],
	shipped: ['delivered'],
	delivered: [],
	cancelled: [],
	refunded: []
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
	pending: 'Очікує оплату',
	success: 'Оплачено',
	failed: 'Відхилено',
	refunded: 'Повернено'
};

export const PRINT_STATUS_LABELS: Record<string, string> = {
	queued: 'У черзі',
	processing: 'Друкується',
	ready: 'Готово',
	failed: 'Помилка'
};

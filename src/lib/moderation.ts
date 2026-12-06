// Types mirror des-docs/openapi.yaml (ModerationDesign, ModerationOrder, Report).
import type { OrderStatus } from '#lib/orders';
import type { Paged, UserSummary } from '#lib/staff';

export type DesignStatus = 'draft' | 'pending_moderation' | 'published' | 'rejected' | 'hidden';

export const DESIGN_STATUS_LABELS: Record<DesignStatus, string> = {
	draft: 'Чернетка',
	pending_moderation: 'На модерації',
	published: 'Опубліковано',
	rejected: 'Відхилено',
	hidden: 'Приховано'
};

export interface ModerationDesign {
	id: string;
	title: string | null;
	description?: string | null;
	tags?: string[];
	status: DesignStatus;
	previewUrl?: string | null;
	baseProduct: { id: string; name: string };
	author: UserSummary;
	viewCount: number;
	orderCount: number;
	updatedAt: string;
	createdAt: string;
	rejectionReason?: string | null;
	hiddenReason?: string | null;
	rightsConfirmedAt?: string | null;
	versionId: string;
	versionNumber: number;
	versionSource: 'author' | 'order_snapshot';
	dpiInfo: {
		minDpi: number;
		images: { fileId: string; widthPx: number; heightPx: number; dpi: number }[];
	};
	reportCount: number;
}

export type ModerationDesignList = Paged<ModerationDesign>;

export type ModerationAction = 'approve' | 'reject' | 'hide' | 'restore';

export interface ModerationOrder {
	id: string;
	orderNumber: string;
	status: OrderStatus;
	paymentStatus: string;
	paymentMethod: string;
	totalMinor: number;
	currency: string;
	itemCount: number;
	createdAt: string;
	designs: { id: string; title: string | null; previewUrl?: string | null }[];
}

export type ModerationOrderList = Paged<ModerationOrder>;

export type ReportReason = 'copyright' | 'offensive' | 'illegal' | 'spam' | 'other';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
	copyright: 'Порушення авторських прав',
	offensive: 'Образливий вміст',
	illegal: 'Незаконний вміст',
	spam: 'Спам',
	other: 'Інше'
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
	open: 'Нова',
	reviewing: 'Розглядається',
	resolved: 'Закрита',
	dismissed: 'Відхилена'
};

export interface Report {
	id: string;
	designId: string;
	designTitle?: string;
	reporter: UserSummary;
	reason: ReportReason;
	details?: string | null;
	status: ReportStatus;
	resolutionAction?: 'none' | 'design_hidden';
	resolutionNote?: string | null;
	createdAt: string;
	resolvedAt?: string | null;
}

export type ReportList = Paged<Report>;

/** Які рішення доступні дизайну в цьому статусі (див. planDesignDecision у бекенді). */
export function designActions(status: DesignStatus): ModerationAction[] {
	switch (status) {
		case 'pending_moderation':
			return ['approve', 'reject'];
		case 'published':
			return ['hide'];
		case 'hidden':
			return ['restore'];
		default:
			return [];
	}
}

/** DPI нижче 72 блокує замовлення, 72..149 попередження (PRODUCT_SPEC 5.2). */
export function dpiLevel(dpi: number): 'low' | 'warning' | 'ok' {
	if (dpi < 72) return 'low';
	if (dpi < 150) return 'warning';
	return 'ok';
}

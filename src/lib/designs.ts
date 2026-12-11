import type { DesignCanvas } from '#lib/design-preview';

export interface DesignSummary {
	id: string;
	title: string | null;
	description: string | null;
	tags: string[];
	status: string;
	canvas: DesignCanvas;
	baseProduct: { id: string; name: string; slug: string } | null;
	author: { id: string; fullName: string; avatarUrl?: string | null };
	updatedAt: string;
	publishedAt: string | null;
	viewCount: number;
	orderCount: number;
	copiesCount: number;
}

export interface DesignList {
	items: DesignSummary[];
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export function designPath(design: { id: string }): string {
	return `/designs/${design.id}`;
}

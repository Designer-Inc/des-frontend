// Print area bounds (FR-14): objects must stay inside the print area.
// All values are canvas pixels (ADR-0004).

export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** Tolerance for floating point noise after Fabric transforms. */
const EPSILON = 0.5;

export function isInside(box: Box, areaWidth: number, areaHeight: number): boolean {
	return (
		box.left >= -EPSILON &&
		box.top >= -EPSILON &&
		box.left + box.width <= areaWidth + EPSILON &&
		box.top + box.height <= areaHeight + EPSILON
	);
}

/**
 * Shift needed to bring an axis-aligned box back inside the area.
 * A box larger than the area is pinned to the top-left edge.
 */
export function clampShift(box: Box, areaWidth: number, areaHeight: number): { dx: number; dy: number } {
	const axis = (start: number, size: number, limit: number) => {
		if (size >= limit || start < 0) return -start;
		if (start + size > limit) return limit - (start + size);
		return 0;
	};
	return {
		dx: axis(box.left, box.width, areaWidth),
		dy: axis(box.top, box.height, areaHeight)
	};
}

export function pxToMm(px: number, pxPerMm: number): number {
	return Math.round((px / pxPerMm) * 10) / 10;
}

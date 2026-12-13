// Print quality rules from PRODUCT_SPEC.md 5.2.

export const MIN_DPI = 72;
export const GOOD_DPI = 150;
export const MIN_IMAGE_SIDE_PX = 1000;

export type DpiLevel = "too_low" | "warning" | "ok";

export function effectiveDpi(imageWidthPx: number, printedWidthMm: number): number | null {
	if (imageWidthPx <= 0 || printedWidthMm <= 0) {
		return null;
	}

	return imageWidthPx / (printedWidthMm / 25.4);
}

export function dpiLevel(dpi: number): DpiLevel {
	if (dpi < MIN_DPI) return "too_low";
	if (dpi < GOOD_DPI) return "warning";
	return "ok";
}

export function isTooSmall(widthPx: number, heightPx: number): boolean {
	return widthPx < MIN_IMAGE_SIDE_PX || heightPx < MIN_IMAGE_SIDE_PX;
}

const UNSAFE_SVG: Array<[RegExp, string]> = [
	[/<script[\s>]/i, "скрипт"],
	[/\son[a-z]+\s*=/i, "обробник події"],
	[/<foreignObject[\s>]/i, "foreignObject"],
	[/(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|\/\/)/i, "зовнішнє посилання"]
];

export function unsafeSvgReason(text: string): string | null {
	const found = UNSAFE_SVG.filter(([pattern]) => pattern.test(text)).map(([, label]) => label);
	return found.length > 0 ? found.join(", ") : null;
}

export interface PlacedImage {
	/** Natural width of the file in px (Fabric `width` of an image). */
	widthPx: number;
	scaleX: number;
}

/**
 * Lowest effective DPI among the images on the canvas: the one that decides
 * whether the design can go to the cart (FR-15). `layer` counts from 0.
 */
export function worstDpi(
	images: Array<PlacedImage & { layer: number }>,
	pxPerMm: number
): { dpi: number; level: DpiLevel; layer: number } | null {
	let worst: { dpi: number; level: DpiLevel; layer: number } | null = null;
	if (pxPerMm <= 0) return null;
	for (const image of images) {
		const printedWidthMm = (image.widthPx * Math.abs(image.scaleX)) / pxPerMm;
		const dpi = effectiveDpi(image.widthPx, printedWidthMm);
		if (dpi === null) continue;
		if (!worst || dpi < worst.dpi) worst = { dpi, level: dpiLevel(dpi), layer: image.layer };
	}
	return worst;
}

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

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MIN_IMAGE_SIDE_PX = 1000;
export const MIN_DPI = 72;
export const GOOD_DPI = 150;

export const ACCEPTED_MIME = ["image/png", "image/jpeg", "image/svg+xml"] as const;

export type ArtworkIssueCode =
	| "UNSUPPORTED_MEDIA_TYPE"
	| "PAYLOAD_TOO_LARGE"
	| "IMAGE_TOO_SMALL"
	| "UNSAFE_SVG";

export interface ArtworkIssue {
	code: ArtworkIssueCode;
	message: string;
}

export type DpiLevel = "too_low" | "warning" | "ok";

const UNSAFE_SVG_PATTERNS: Array<[RegExp, string]> = [
	[/<script[\s>]/i, "скрипт"],
	[/\son[a-z]+\s*=/i, "обробник події"],
	[/<foreignObject[\s>]/i, "foreignObject"],
	[/(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|\/\/)/i, "зовнішнє посилання"]
];

export function checkFileMeta(file: { type: string; size: number }): ArtworkIssue[] {
	const issues: ArtworkIssue[] = [];

	if (!(ACCEPTED_MIME as readonly string[]).includes(file.type)) {
		issues.push({
			code: "UNSUPPORTED_MEDIA_TYPE",
			message: "Підтримуються лише PNG, JPEG і SVG"
		});
	}

	if (file.size > MAX_FILE_BYTES) {
		issues.push({
			code: "PAYLOAD_TOO_LARGE",
			message: "Файл більший за 10 МБ"
		});
	}

	return issues;
}

export function checkImageSize(widthPx: number, heightPx: number): ArtworkIssue[] {
	if (widthPx >= MIN_IMAGE_SIDE_PX && heightPx >= MIN_IMAGE_SIDE_PX) {
		return [];
	}

	return [
		{
			code: "IMAGE_TOO_SMALL",
			message: `Мінімальний розмір ${MIN_IMAGE_SIDE_PX}×${MIN_IMAGE_SIDE_PX} px`
		}
	];
}

export function checkSvg(text: string): ArtworkIssue[] {
	const found = UNSAFE_SVG_PATTERNS.filter(([pattern]) => pattern.test(text)).map(
		([, label]) => label
	);

	if (found.length === 0) {
		return [];
	}

	return [
		{
			code: "UNSAFE_SVG",
			message: `SVG містить заборонений вміст: ${found.join(", ")}`
		}
	];
}

export function effectiveDpi(widthPx: number, printedWidthMm: number): number | null {
	if (widthPx <= 0 || printedWidthMm <= 0) {
		return null;
	}

	return widthPx / (printedWidthMm / 25.4);
}

export function dpiLevel(dpi: number): DpiLevel {
	if (dpi < MIN_DPI) return "too_low";
	if (dpi < GOOD_DPI) return "warning";
	return "ok";
}

// SVG is rendered as vector, so DPI is not limited by its pixel size.
export function svgPixelSize(text: string): { width: number; height: number } | null {
	const root = /<svg\b[^>]*>/i.exec(text)?.[0];
	if (!root) {
		return null;
	}

	const width = attributePx(root, "width");
	const height = attributePx(root, "height");
	if (width && height) {
		return { width, height };
	}

	const viewBox = attributeValue(root, "viewBox");
	const parts = viewBox?.split(/[\s,]+/).map(Number) ?? [];
	if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
		return { width: parts[2], height: parts[3] };
	}

	return null;
}

function attributeValue(tag: string, name: string): string | null {
	const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag);
	return match?.[1] ?? null;
}

function attributePx(tag: string, name: string): number | null {
	const value = attributeValue(tag, name);
	if (!value) {
		return null;
	}

	const match = /^([\d.]+)(px)?$/i.exec(value.trim());
	const parsed = match ? Number(match[1]) : Number.NaN;
	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

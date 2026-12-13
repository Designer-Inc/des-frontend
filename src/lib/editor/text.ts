// Text rules (FR-12): at most 100 characters, no empty text, a fixed palette.

export const TEXT_MAX_LENGTH = 100;
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 300;

/** Same palette as GET /config `textColors`. */
export const TEXT_COLORS = [
	'#111111',
	'#ffffff',
	'#f2b705',
	'#2255aa',
	'#d64545',
	'#2e7d32',
	'#8a8a8a',
	'#d9c7a3'
] as const;

export const TEXT_COLOR_NAMES: Record<string, string> = {
	'#111111': 'Чорний',
	'#ffffff': 'Білий',
	'#f2b705': 'Жовтий',
	'#2255aa': 'Синій',
	'#d64545': 'Червоний',
	'#2e7d32': 'Зелений',
	'#8a8a8a': 'Сірий',
	'#d9c7a3': 'Бежевий'
};

export function clampText(text: string): string {
	return [...text].slice(0, TEXT_MAX_LENGTH).join('');
}

export function textLength(text: string): number {
	return [...text].length;
}

export function clampFontSize(value: number): number {
	if (!Number.isFinite(value)) return 48;
	return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(value)));
}

function luminance(hex: string): number | null {
	const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
	if (!match) return null;
	const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join('') : match[1];
	const [r, g, b] = [0, 2, 4].map((i) => {
		const channel = parseInt(digits.slice(i, i + 2), 16) / 255;
		return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Default text colour that stays readable on the product colour. */
export function contrastText(productHex: string | null | undefined): string {
	const value = luminance(productHex ?? '');
	if (value === null) return '#111111';
	return value > 0.4 ? '#111111' : '#ffffff';
}

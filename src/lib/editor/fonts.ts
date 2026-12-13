// The five print fonts (PRODUCT_SPEC 5.2, des-docs/assets/fonts). The canvas
// stores the font id (`pt_serif`), the same value the backend validates and the
// print worker registers, so the browser registers each face under that id too.

export type FontId = 'inter' | 'montserrat' | 'pt_serif' | 'bitter' | 'caveat';

interface FontFile {
	path: string;
	weight: 400 | 700;
	style: 'normal' | 'italic';
}

export interface EditorFont {
	id: FontId;
	label: string;
	italic: boolean;
	files: FontFile[];
}

const BASE = '/assets/fonts';

function files(dir: string, names: [string, string, string?, string?]): FontFile[] {
	const [regular, bold, italic, boldItalic] = names;
	const list: FontFile[] = [
		{ path: `${BASE}/${dir}/${regular}`, weight: 400, style: 'normal' },
		{ path: `${BASE}/${dir}/${bold}`, weight: 700, style: 'normal' }
	];
	if (italic) list.push({ path: `${BASE}/${dir}/${italic}`, weight: 400, style: 'italic' });
	if (boldItalic) list.push({ path: `${BASE}/${dir}/${boldItalic}`, weight: 700, style: 'italic' });
	return list;
}

export const EDITOR_FONTS: EditorFont[] = [
	{
		id: 'inter',
		label: 'Inter',
		italic: true,
		files: files('inter', ['Inter-400.ttf', 'Inter-700.ttf', 'Inter-Italic-400.ttf', 'Inter-Italic-700.ttf'])
	},
	{
		id: 'montserrat',
		label: 'Montserrat',
		italic: true,
		files: files('montserrat', [
			'Montserrat-400.ttf',
			'Montserrat-700.ttf',
			'Montserrat-Italic-400.ttf',
			'Montserrat-Italic-700.ttf'
		])
	},
	{
		id: 'pt_serif',
		label: 'PT Serif',
		italic: true,
		files: files('pt_serif', [
			'PT_Serif-Web-Regular.ttf',
			'PT_Serif-Web-Bold.ttf',
			'PT_Serif-Web-Italic.ttf',
			'PT_Serif-Web-BoldItalic.ttf'
		])
	},
	{
		id: 'bitter',
		label: 'Bitter',
		italic: true,
		files: files('bitter', ['Bitter-400.ttf', 'Bitter-700.ttf', 'Bitter-Italic-400.ttf', 'Bitter-Italic-700.ttf'])
	},
	// Caveat has no italic file; a synthetic slant would not match the print.
	{ id: 'caveat', label: 'Caveat', italic: false, files: files('caveat', ['Caveat-400.ttf', 'Caveat-700.ttf']) }
];

export const DEFAULT_FONT: FontId = 'inter';

/**
 * Font id for a stored `fontFamily`. Older drafts saved the CSS family name
 * (`Inter`, `PT Serif`); the backend only accepts ids, so map them back.
 */
export function fontId(family: unknown): FontId {
	const key = String(family ?? '')
		.replace(/["']/g, '')
		.split(',')[0]
		.trim()
		.toLowerCase()
		.replace(/[\s-]+/g, '_');
	return EDITOR_FONTS.find((font) => font.id === key)?.id ?? DEFAULT_FONT;
}

export function supportsItalic(id: FontId): boolean {
	return EDITOR_FONTS.find((font) => font.id === id)?.italic ?? false;
}

export function fontWeight(value: unknown): 400 | 700 {
	return value === 'bold' || Number(value) >= 600 ? 700 : 400;
}

/** Distinct font ids used by the text objects of a canvas. */
export function fontsInCanvas(objects: Array<Record<string, unknown>> | undefined): FontId[] {
	const ids = (objects ?? [])
		.filter((object) => typeof object.fontFamily === 'string')
		.map((object) => fontId(object.fontFamily));
	return [...new Set(ids)];
}

/** Stored canvas objects with `fontFamily` rewritten to ids. */
export function withFontIds<T extends Record<string, unknown>>(objects: T[]): T[] {
	return objects.map((object) =>
		typeof object.fontFamily === 'string' ? { ...object, fontFamily: fontId(object.fontFamily) } : object
	);
}

let registered = false;

// FontFace objects only download on load(), so registering all faces is cheap.
function register(): void {
	if (registered || typeof document === 'undefined' || typeof FontFace === 'undefined') return;
	registered = true;
	for (const font of EDITOR_FONTS) {
		for (const file of font.files) {
			const face = new FontFace(font.id, `url(${file.path}) format('truetype')`, {
				weight: String(file.weight),
				style: file.style,
				display: 'block'
			});
			document.fonts.add(face);
		}
	}
}

/**
 * Download the faces of the given fonts before Fabric measures text with
 * them; otherwise wrapping is computed with a fallback font and stays wrong.
 */
export async function loadFonts(ids: FontId[]): Promise<void> {
	register();
	if (typeof document === 'undefined' || !document.fonts) return;
	const loads = ids.flatMap((id) => {
		const font = EDITOR_FONTS.find((entry) => entry.id === id);
		return (font?.files ?? []).map((file) =>
			document.fonts.load(`${file.style} ${file.weight} 16px "${id}"`, 'Aa Її')
		);
	});
	await Promise.allSettled(loads);
}

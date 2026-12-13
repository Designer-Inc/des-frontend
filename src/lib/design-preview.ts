import { withFontIds } from './editor/fonts';

export interface DesignCanvas {
	widthMm: number;
	heightMm: number;
	pxPerMm: number;
	objects?: Array<Record<string, unknown>>;
}

export interface Placement {
	x: number;
	y: number;
	w: number;
}

// Positions are percentages of the product image. They stand in for calibrated
// mockups until every product has a real mockup file with print-area offsets.
const PLACEMENTS: Record<string, Placement> = {
	'classic-tshirt': { x: 32, y: 30, w: 36 },
	'heavy-tshirt': { x: 32, y: 30, w: 36 },
	'classic-hoodie': { x: 37, y: 33, w: 26 },
	'oversize-hoodie': { x: 37, y: 33, w: 26 },
	'classic-mug': { x: 33, y: 46, w: 28 },
	'enamel-mug': { x: 33, y: 46, w: 28 },
	'art-poster': { x: 28, y: 14, w: 43 },
	'poster-a2': { x: 29.5, y: 14.5, w: 41.5 },
	'eco-bag': { x: 39, y: 46, w: 22 },
	'canvas-tote': { x: 38, y: 46, w: 24 }
};

const DEFAULT_PLACEMENT: Placement = { x: 30, y: 30, w: 40 };

export function printPlacement(slug: string): Placement {
	return PLACEMENTS[slug] ?? DEFAULT_PLACEMENT;
}

/** Only calibrated products get the mockup under the editor canvas; others keep a flat fill. */
export function hasCalibratedMockup(slug: string): boolean {
	return Object.hasOwn(PLACEMENTS, slug);
}

export function canvasSize(canvas: DesignCanvas): { width: number; height: number } {
	return {
		width: Math.max(1, Math.round(canvas.widthMm * canvas.pxPerMm)),
		height: Math.max(1, Math.round(canvas.heightMm * canvas.pxPerMm))
	};
}

// Seed designs store rect/circle as {type:"shape", shape:"rect"}; Fabric only
// knows the native types, so translate before loading. Text fonts are mapped to
// the font ids the faces are registered under (older drafts saved "PT Serif").
export function normalizeCanvas(source: DesignCanvas): Record<string, unknown> {
	const objects = (source.objects ?? []).map((raw) => {
		if (raw.type !== 'shape') return raw;
		const { shape, ...rest } = raw;
		if (shape === 'circle') {
			const side = Math.min(Number(rest.width ?? 0), Number(rest.height ?? 0));
			return { ...rest, type: 'circle', radius: side / 2 };
		}
		return { ...rest, type: 'rect' };
	});
	return { ...source, objects: withFontIds(objects) };
}

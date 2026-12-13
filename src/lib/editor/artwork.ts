// Client-side checks for a user's own image (IXMD-15 acceptance criteria).
// They mirror the backend (FR-11): failing early saves a slow upload.

import { MIN_IMAGE_SIDE_PX, isTooSmall } from './print-quality';

/** PRODUCT_SPEC 3.x and GET /config `maxArtworkBytes`: 20 MB. */
export const ARTWORK_MAX_BYTES = 20 * 1024 * 1024;

const ALLOWED: Record<string, string[]> = {
	'image/png': ['png'],
	'image/jpeg': ['jpg', 'jpeg'],
	'image/svg+xml': ['svg']
};

export const ARTWORK_ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';

export const ARTWORK_ERRORS = {
	type: 'Підтримуються лише PNG, JPG, SVG',
	size: 'Файл завеликий: максимальний розмір 20 МБ',
	empty: 'Файл порожній',
	decode: 'Не вдалося відкрити зображення. Перевірте, що файл не пошкоджений',
	dimensions: `Зображення замале: потрібно щонайменше ${MIN_IMAGE_SIDE_PX}×${MIN_IMAGE_SIDE_PX} px`
} as const;

export type ArtworkCheck = { ok: true } | { ok: false; error: string };

function extension(name: string): string {
	const dot = name.lastIndexOf('.');
	return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export function checkArtwork(file: Pick<File, 'name' | 'type' | 'size'>): ArtworkCheck {
	const ext = extension(file.name);
	// Some systems report an empty MIME type, so fall back to the extension.
	const typeOk = file.type
		? (ALLOWED[file.type]?.includes(ext) ?? false)
		: Object.values(ALLOWED).some((exts) => exts.includes(ext));

	if (!typeOk) return { ok: false, error: ARTWORK_ERRORS.type };
	if (file.size === 0) return { ok: false, error: ARTWORK_ERRORS.empty };
	if (file.size > ARTWORK_MAX_BYTES) return { ok: false, error: ARTWORK_ERRORS.size };
	return { ok: true };
}

/** Pixel size check for a decoded raster image. */
export function checkDimensions(width: number, height: number): ArtworkCheck {
	if (!width || !height) return { ok: false, error: ARTWORK_ERRORS.decode };
	if (isTooSmall(width, height)) {
		return { ok: false, error: `${ARTWORK_ERRORS.dimensions}, а у файлі ${width}×${height} px` };
	}
	return { ok: true };
}

/**
 * Decodes a PNG or JPEG in the browser to read its size before uploading.
 * SVG has no fixed pixel size here; the server checks it.
 */
export async function readRasterSize(file: Blob): Promise<{ width: number; height: number } | null> {
	try {
		const bitmap = await createImageBitmap(file);
		const size = { width: bitmap.width, height: bitmap.height };
		bitmap.close();
		return size;
	} catch {
		return null;
	}
}

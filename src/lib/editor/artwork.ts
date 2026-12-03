// Client-side checks for a user's own image (IXMD-15 acceptance criteria).

export const ARTWORK_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED: Record<string, string[]> = {
	'image/png': ['png'],
	'image/jpeg': ['jpg', 'jpeg'],
	'image/svg+xml': ['svg']
};

export const ARTWORK_ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml';

export const ARTWORK_ERRORS = {
	type: 'Підтримуються лише PNG, JPG, SVG',
	size: 'Файл завеликий: максимальний розмір 10 МБ',
	empty: 'Файл порожній',
	decode: 'Не вдалося відкрити зображення. Перевірте, що файл не пошкоджений'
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

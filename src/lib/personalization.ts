// Персоналізація тиражу списком імен (FR-30). Типи повторюють PersonalizationList
// і PersonalizationValidation з openapi.yaml.

export interface RowError {
	row: number;
	message: string;
}

export interface PersonalizationList {
	id: string;
	fileName: string;
	names: string[];
	rowCount: number;
	status: 'parsed' | 'invalid';
	errors?: RowError[];
	createdAt: string;
}

export interface PersonalizationValidation {
	fits: boolean;
	longestName: string;
	recommendedFontSizePt: number;
	overflowNames?: string[];
	message?: string;
}

export interface TextElementOption {
	id: string;
	label: string;
}

interface CanvasObject {
	type?: unknown;
	id?: unknown;
	text?: unknown;
}

/** Текстові поля дизайну, які можна підставляти зі списку: `textbox` зі стабільним `id`. */
export function textElementsOf(canvas: { objects?: unknown } | null | undefined): TextElementOption[] {
	const objects = Array.isArray(canvas?.objects) ? (canvas.objects as CanvasObject[]) : [];
	const result: TextElementOption[] = [];
	for (const object of objects) {
		if (!object || String(object.type ?? '').toLowerCase() !== 'textbox') continue;
		if (typeof object.id !== 'string' || object.id.length === 0) continue;
		const text = typeof object.text === 'string' ? object.text.trim().replace(/\s+/g, ' ') : '';
		result.push({ id: object.id, label: text ? `«${text.length > 30 ? `${text.slice(0, 30)}…` : text}»` : object.id });
	}
	return result;
}

/** Скільки рядків помилок показувати одразу; решта згортається. */
export const MAX_SHOWN_ERRORS = 8;

export const LIST_ACCEPT = '.csv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

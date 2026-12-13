// Keyboard shortcuts of the editor. Kept pure so the rules are testable:
// nothing fires while the user types in a field or edits text on the canvas.

export type EditorAction =
	| { type: 'undo' }
	| { type: 'redo' }
	| { type: 'delete' }
	| { type: 'deselect' }
	| { type: 'nudge'; dx: number; dy: number };

export interface KeyInput {
	key: string;
	ctrlKey: boolean;
	metaKey: boolean;
	shiftKey: boolean;
	altKey: boolean;
}

/** Canvas px per arrow press; Shift moves ten times further. */
export const NUDGE_STEP = 1;
export const NUDGE_BIG_STEP = 10;

const ARROWS: Record<string, [number, number]> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1]
};

/** Inputs, selects and Fabric's hidden textarea keep their own keys. */
export function isTypingTarget(element: { tagName?: string; isContentEditable?: boolean } | null): boolean {
	if (!element) return false;
	const tag = (element.tagName ?? '').toUpperCase();
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable === true;
}

export function editorShortcut(event: KeyInput, typing: boolean): EditorAction | null {
	if (typing || event.altKey) return null;
	const command = event.ctrlKey || event.metaKey;
	const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

	if (command) {
		// Physical Z/Y on a Ukrainian layout report "я" and "н".
		if ((key === 'z' || key === 'я') && event.shiftKey) return { type: 'redo' };
		if (key === 'z' || key === 'я') return { type: 'undo' };
		if (key === 'y' || key === 'н') return { type: 'redo' };
		return null;
	}

	if (key === 'Delete' || key === 'Backspace') return { type: 'delete' };
	if (key === 'Escape') return { type: 'deselect' };

	const arrow = ARROWS[key];
	if (arrow) {
		const step = event.shiftKey ? NUDGE_BIG_STEP : NUDGE_STEP;
		return { type: 'nudge', dx: arrow[0] * step, dy: arrow[1] * step };
	}
	return null;
}

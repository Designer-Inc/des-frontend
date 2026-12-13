// Local backup of the canvas (FR-17: at most 30 s of work may be lost). The
// server draft needs a login and is saved every 30 s; this copy in
// localStorage also covers guests, a closed tab and a failed autosave.

export interface StoredDraft {
	savedAt: number;
	printAreaId: string;
	canvas: { objects?: unknown[] } & Record<string, unknown>;
}

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const AUTOSAVE_INTERVAL_MS = 30_000;

export function draftKey(productId: string, printAreaId: string, designId: string | null): string {
	return `des-editor-draft:${productId}:${printAreaId}:${designId ?? 'new'}`;
}

export function writeDraft(storage: DraftStorage | null, key: string, draft: StoredDraft): void {
	if (!storage) return;
	try {
		storage.setItem(key, JSON.stringify(draft));
	} catch {
		// Quota or private mode: the server autosave still runs.
	}
}

export function readDraft(
	storage: DraftStorage | null,
	key: string,
	printAreaId: string,
	now: number
): StoredDraft | null {
	if (!storage) return null;
	try {
		const raw = storage.getItem(key);
		if (!raw) return null;
		const draft = JSON.parse(raw) as Partial<StoredDraft>;
		const valid =
			typeof draft.savedAt === 'number' &&
			now - draft.savedAt <= DRAFT_MAX_AGE_MS &&
			draft.printAreaId === printAreaId &&
			Array.isArray(draft.canvas?.objects) &&
			draft.canvas.objects.length > 0;
		if (!valid) {
			storage.removeItem(key);
			return null;
		}
		return draft as StoredDraft;
	} catch {
		return null;
	}
}

export function clearDraft(storage: DraftStorage | null, ...keys: string[]): void {
	if (!storage) return;
	for (const key of keys) {
		try {
			storage.removeItem(key);
		} catch {
			// Ignore blocked storage.
		}
	}
}

/** The server autosave runs only for a signed-in user with real changes. */
export function shouldAutosave(state: {
	signedIn: boolean;
	dirty: boolean;
	saving: boolean;
	objectCount: number;
}): boolean {
	return state.signedIn && state.dirty && !state.saving && state.objectCount > 0;
}

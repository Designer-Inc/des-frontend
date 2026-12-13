import { describe, expect, it } from 'bun:test';
import { clearDraft, draftKey, DRAFT_MAX_AGE_MS, readDraft, shouldAutosave, writeDraft } from './draft';

function memory() {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (key: string) => map.get(key) ?? null,
		setItem: (key: string, value: string) => void map.set(key, value),
		removeItem: (key: string) => void map.delete(key)
	};
}

const canvas = { printAreaId: 'a1', objects: [{ type: 'textbox', text: 'Привіт' }] };

describe('local draft', () => {
	it('keys drafts by product, print area and design', () => {
		expect(draftKey('p1', 'a1', null)).toBe('des-editor-draft:p1:a1:new');
		expect(draftKey('p1', 'a1', 'd1')).toBe('des-editor-draft:p1:a1:d1');
	});

	it('reads back a fresh draft', () => {
		const storage = memory();
		writeDraft(storage, 'k', { savedAt: 1000, printAreaId: 'a1', canvas });
		expect(readDraft(storage, 'k', 'a1', 2000)?.canvas).toEqual(canvas);
	});

	it('drops stale, empty or foreign drafts', () => {
		const storage = memory();
		writeDraft(storage, 'old', { savedAt: 0, printAreaId: 'a1', canvas });
		expect(readDraft(storage, 'old', 'a1', DRAFT_MAX_AGE_MS + 1)).toBeNull();
		expect(storage.map.has('old')).toBe(false);

		writeDraft(storage, 'empty', { savedAt: 0, printAreaId: 'a1', canvas: { objects: [] } });
		expect(readDraft(storage, 'empty', 'a1', 1)).toBeNull();

		writeDraft(storage, 'area', { savedAt: 0, printAreaId: 'a2', canvas });
		expect(readDraft(storage, 'area', 'a1', 1)).toBeNull();
	});

	it('survives broken JSON and missing storage', () => {
		const storage = memory();
		storage.setItem('k', '{');
		expect(readDraft(storage, 'k', 'a1', 1)).toBeNull();
		expect(readDraft(null, 'k', 'a1', 1)).toBeNull();
		clearDraft(storage, 'k');
		expect(storage.map.size).toBe(0);
	});
});

describe('autosave', () => {
	const base = { signedIn: true, dirty: true, saving: false, objectCount: 1 };

	it('saves a signed-in user with changes', () => {
		expect(shouldAutosave(base)).toBe(true);
	});

	it('skips guests, clean, busy or empty canvases', () => {
		expect(shouldAutosave({ ...base, signedIn: false })).toBe(false);
		expect(shouldAutosave({ ...base, dirty: false })).toBe(false);
		expect(shouldAutosave({ ...base, saving: true })).toBe(false);
		expect(shouldAutosave({ ...base, objectCount: 0 })).toBe(false);
	});
});

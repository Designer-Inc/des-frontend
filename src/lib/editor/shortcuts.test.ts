import { describe, expect, it } from 'bun:test';
import { editorShortcut, isTypingTarget, type KeyInput } from './shortcuts';

const key = (value: string, extra: Partial<KeyInput> = {}): KeyInput => ({
	key: value,
	ctrlKey: false,
	metaKey: false,
	shiftKey: false,
	altKey: false,
	...extra
});

describe('editor shortcuts', () => {
	it('maps undo and redo on Windows and macOS', () => {
		expect(editorShortcut(key('z', { ctrlKey: true }), false)).toEqual({ type: 'undo' });
		expect(editorShortcut(key('Z', { metaKey: true, shiftKey: true }), false)).toEqual({ type: 'redo' });
		expect(editorShortcut(key('y', { ctrlKey: true }), false)).toEqual({ type: 'redo' });
	});

	it('works with the Ukrainian layout', () => {
		expect(editorShortcut(key('я', { ctrlKey: true }), false)).toEqual({ type: 'undo' });
		expect(editorShortcut(key('н', { ctrlKey: true }), false)).toEqual({ type: 'redo' });
	});

	it('deletes, deselects and nudges', () => {
		expect(editorShortcut(key('Delete'), false)).toEqual({ type: 'delete' });
		expect(editorShortcut(key('Backspace'), false)).toEqual({ type: 'delete' });
		expect(editorShortcut(key('Escape'), false)).toEqual({ type: 'deselect' });
		expect(editorShortcut(key('ArrowLeft'), false)).toEqual({ type: 'nudge', dx: -1, dy: 0 });
		expect(editorShortcut(key('ArrowDown', { shiftKey: true }), false)).toEqual({ type: 'nudge', dx: 0, dy: 10 });
	});

	it('stays quiet while typing and for other keys', () => {
		expect(editorShortcut(key('Delete'), true)).toBeNull();
		expect(editorShortcut(key('z', { ctrlKey: true }), true)).toBeNull();
		expect(editorShortcut(key('c', { ctrlKey: true }), false)).toBeNull();
		expect(editorShortcut(key('a'), false)).toBeNull();
	});
});

describe('typing targets', () => {
	it('recognises fields and editable content', () => {
		expect(isTypingTarget({ tagName: 'input' })).toBe(true);
		expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true);
		expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
		expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false);
		expect(isTypingTarget(null)).toBe(false);
	});
});

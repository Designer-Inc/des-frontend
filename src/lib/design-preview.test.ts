import { expect, test } from 'bun:test';
import {
	canvasSize,
	hasCalibratedMockup,
	normalizeCanvas,
	printPlacement,
	type DesignCanvas
} from './design-preview';

const canvas: DesignCanvas = {
	widthMm: 300,
	heightMm: 400,
	pxPerMm: 2.5,
	objects: [
		{ type: 'textbox', text: 'LESS', width: 300, height: 100 },
		{ type: 'shape', shape: 'rect', width: 200, height: 6 },
		{ type: 'shape', shape: 'circle', width: 80, height: 80 }
	]
};

test('canvasSize converts millimetres to mockup pixels', () => {
	expect(canvasSize(canvas)).toEqual({ width: 750, height: 1000 });
});

test('normalizeCanvas translates seed shapes to Fabric types', () => {
	const objects = normalizeCanvas(canvas).objects as Array<Record<string, unknown>>;
	expect(objects[1]).toMatchObject({ type: 'rect', width: 200, height: 6 });
	expect(objects[1].shape).toBeUndefined();
	expect(objects[2]).toMatchObject({ type: 'circle', radius: 40 });
});

test('printPlacement knows product slugs and falls back', () => {
	expect(printPlacement('classic-mug')).toEqual({ x: 33, y: 46, w: 28 });
	expect(printPlacement('unknown-product')).toEqual({ x: 30, y: 30, w: 40 });
});

test('hasCalibratedMockup is true only for products with a placement', () => {
	expect(hasCalibratedMockup('classic-tshirt')).toBe(true);
	expect(hasCalibratedMockup('poster-a2')).toBe(true);
	expect(hasCalibratedMockup('unknown-product')).toBe(false);
	expect(hasCalibratedMockup('toString')).toBe(false);
});

test('normalizeCanvas stores font ids for text', () => {
	const objects = normalizeCanvas({
		...canvas,
		objects: [{ type: 'textbox', text: 'Рік', fontFamily: 'PT Serif' }]
	}).objects as Array<Record<string, unknown>>;
	expect(objects[0].fontFamily).toBe('pt_serif');
});

import { describe, expect, it } from 'bun:test';
import {
	draftFromProduct,
	draftToInput,
	emptyDraft,
	fileIdFromUrl,
	toSignedMinor,
	type ProductDraft,
	type ProductResponse
} from './catalog-admin';

const FILE = '11111111-2222-4333-8444-555555555555';

function validDraft(): ProductDraft {
	return {
		...emptyDraft(),
		name: 'Футболка Classic',
		categoryId: 'c1',
		price: '549,90',
		variants: [
			{ id: null, sku: 'TS-BLK-M', colorName: 'Чорний', colorHex: '#000000', size: 'M', priceDelta: '0', stock: '10', mockupFileId: null, isActive: true }
		]
	};
}

describe('draftToInput', () => {
	it('converts a valid draft, turning hryvnias into kopecks and omitting an empty slug', () => {
		const result = draftToInput(validDraft());
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.input.basePriceMinor).toBe(54990);
		expect('slug' in result.input).toBe(false);
		expect(result.input.variants[0]).toMatchObject({ sku: 'TS-BLK-M', stockQuantity: 10, priceDeltaMinor: 0 });
		expect(result.input.printAreas[0]).toMatchObject({ widthMm: 300, heightMm: 400, minDpi: 150 });
		expect(result.input.description).toBeNull();
	});

	it('reports fields with the same paths the server uses', () => {
		const draft = validDraft();
		draft.name = 'a';
		draft.price = '0';
		draft.categoryId = '';
		draft.variants[0]!.sku = 'не латиниця';
		draft.variants[0]!.colorHex = 'red';
		draft.variants[0]!.stock = '-1';
		draft.printAreas[0]!.minDpi = '10';
		const result = draftToInput(draft);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		const fields = result.issues.map((issue) => issue.field);
		for (const field of ['name', 'price', 'categoryId', 'variants.0.sku', 'variants.0.colorHex', 'variants.0.stock', 'printAreas.0.minDpi']) {
			expect(fields).toContain(field);
		}
	});

	it('requires at least one variant and one print area', () => {
		const draft = { ...validDraft(), variants: [], printAreas: [] };
		const result = draftToInput(draft);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.issues.map((issue) => issue.field)).toEqual(expect.arrayContaining(['variants', 'printAreas']));
	});

	it('rejects duplicate SKU, colour/size pairs and discount tiers', () => {
		const draft = validDraft();
		draft.variants.push({ ...draft.variants[0]!, sku: 'ts-blk-m' });
		draft.discountTiers = [
			{ id: null, minQuantity: '10', discountPercent: '5', isActive: true },
			{ id: null, minQuantity: '10', discountPercent: '8', isActive: true }
		];
		const result = draftToInput(draft);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		const text = result.issues.map((issue) => issue.message).join('|');
		expect(text).toContain('SKU');
		expect(text).toContain('чорний / m');
		expect(text).toContain('Щабель від 10');
	});

	it('keeps ids so a save replaces rows instead of recreating them', () => {
		const draft = validDraft();
		draft.variants[0]!.id = FILE;
		draft.images = [{ id: 'img-1', fileId: FILE, url: `/api/files/${FILE}`, alt: ' фото ' }];
		const result = draftToInput(draft);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.input.variants[0]!.id).toBe(FILE);
		expect(result.input.images[0]).toEqual({ id: 'img-1', fileId: FILE, position: 0, alt: 'фото' });
	});
});

describe('toSignedMinor', () => {
	it('accepts negative price differences', () => {
		expect(toSignedMinor('-12,5')).toBe(-1250);
		expect(toSignedMinor('-0')).toBe(0);
		expect(toSignedMinor('')).toBe(0);
		expect(toSignedMinor('abc')).toBeNull();
	});
});

describe('fileIdFromUrl', () => {
	it('extracts the id from the same-origin file URL', () => {
		expect(fileIdFromUrl(`/api/files/${FILE}`)).toBe(FILE);
		expect(fileIdFromUrl('https://cdn.example/x.png')).toBeNull();
		expect(fileIdFromUrl(null)).toBeNull();
	});
});

describe('draftFromProduct', () => {
	it('round-trips through draftToInput', () => {
		const product: ProductResponse = {
			id: 'p1',
			name: 'Худі',
			slug: 'hudi',
			category: { id: 'c1' },
			description: 'Теплий',
			basePriceMinor: 129900,
			productionMethod: 'dtf',
			fabricType: 'cotton',
			isActive: true,
			isCustomizable: true,
			images: [
				{ id: 'i2', url: `/api/files/${FILE}`, position: 1 },
				{ id: 'i1', url: `/api/files/${FILE}`, position: 0, alt: 'головне' }
			],
			variants: [
				{ id: 'v1', sku: 'H-1', colorName: 'Сірий', colorHex: '#888888', size: 'L', priceDeltaMinor: -500, stockQuantity: 3, mockupUrl: `/api/files/${FILE}`, isActive: true }
			],
			printAreas: [{ id: 'a1', name: 'Спереду', widthMm: 300, heightMm: 400, offsetXMm: 0, offsetYMm: 20, mockupPxPerMm: 3.7795, minDpi: 150 }],
			discountTiers: [{ id: 't1', minQuantity: 10, discountPercent: 5, isActive: true }]
		};
		const draft = draftFromProduct(product);
		expect(draft.price).toBe('1299.00');
		expect(draft.images.map((image) => image.id)).toEqual(['i1', 'i2']);
		expect(draft.variants[0]!.priceDelta).toBe('-5.00');
		const result = draftToInput(draft);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.input).toMatchObject({
			name: 'Худі',
			slug: 'hudi',
			basePriceMinor: 129900,
			productionMethod: 'dtf',
			variants: [{ id: 'v1', priceDeltaMinor: -500, mockupFileId: FILE }],
			discountTiers: [{ id: 't1', minQuantity: 10, discountPercent: 5 }]
		});
	});
});

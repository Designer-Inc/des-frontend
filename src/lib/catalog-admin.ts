// Форма товару в адмінці (FR-40): чернетка з рядками для полів вводу та перетворення
// в ProductAggregateInput з контракту. Межі значень повторюють валідацію бекенду,
// щоб помилки було видно до запиту; остаточну перевірку все одно робить сервер.
import { fromMinor, toMinor } from '#lib/admin';

export type ProductionMethod = 'dtg' | 'dtf' | 'sublimation';

export const PRODUCTION_LABELS: Record<ProductionMethod, string> = {
	dtg: 'DTG (пряма печать)',
	dtf: 'DTF (плівка)',
	sublimation: 'Сублімація'
};

export interface VariantDraft {
	id: string | null;
	sku: string;
	colorName: string;
	colorHex: string;
	size: string;
	priceDelta: string;
	stock: string;
	mockupFileId: string | null;
	isActive: boolean;
}

export interface PrintAreaDraft {
	id: string | null;
	name: string;
	widthMm: string;
	heightMm: string;
	offsetXMm: string;
	offsetYMm: string;
	mockupPxPerMm: string;
	minDpi: string;
}

export interface DiscountTierDraft {
	id: string | null;
	minQuantity: string;
	discountPercent: string;
	isActive: boolean;
}

export interface ImageDraft {
	id: string | null;
	fileId: string;
	url: string;
	alt: string;
}

export interface ProductDraft {
	name: string;
	slug: string;
	categoryId: string;
	description: string;
	price: string;
	productionMethod: ProductionMethod;
	fabricType: string;
	isActive: boolean;
	isCustomizable: boolean;
	images: ImageDraft[];
	variants: VariantDraft[];
	printAreas: PrintAreaDraft[];
	discountTiers: DiscountTierDraft[];
}

export interface ProductAggregateInput {
	name: string;
	slug?: string;
	categoryId: string;
	description: string | null;
	basePriceMinor: number;
	currency: 'UAH';
	productionMethod: ProductionMethod;
	fabricType: string | null;
	isActive: boolean;
	isCustomizable: boolean;
	images: { id: string | null; fileId: string; position: number; alt: string | null }[];
	variants: {
		id: string | null;
		sku: string;
		colorName: string;
		colorHex: string;
		size: string;
		priceDeltaMinor: number;
		stockQuantity: number;
		mockupFileId: string | null;
		isActive: boolean;
	}[];
	printAreas: {
		id: string | null;
		name: string;
		widthMm: number;
		heightMm: number;
		offsetXMm: number;
		offsetYMm: number;
		mockupPxPerMm: number;
		minDpi: number;
	}[];
	discountTiers: { id: string | null; minQuantity: number; discountPercent: number; isActive: boolean }[];
}

export function emptyVariant(): VariantDraft {
	return { id: null, sku: '', colorName: '', colorHex: '#000000', size: '', priceDelta: '0', stock: '0', mockupFileId: null, isActive: true };
}

export function emptyPrintArea(): PrintAreaDraft {
	return { id: null, name: 'Спереду', widthMm: '300', heightMm: '400', offsetXMm: '0', offsetYMm: '0', mockupPxPerMm: '3.7795', minDpi: '150' };
}

export function emptyTier(): DiscountTierDraft {
	return { id: null, minQuantity: '10', discountPercent: '5', isActive: true };
}

export function emptyDraft(): ProductDraft {
	return {
		name: '',
		slug: '',
		categoryId: '',
		description: '',
		price: '',
		productionMethod: 'dtg',
		fabricType: '',
		isActive: true,
		isCustomizable: true,
		images: [],
		variants: [emptyVariant()],
		printAreas: [emptyPrintArea()],
		discountTiers: []
	};
}

// --- З відповіді API у чернетку ---------------------------------------------------

export interface ProductResponse {
	id: string;
	name: string;
	slug: string;
	category?: { id: string } | null;
	description: string | null;
	basePriceMinor: number;
	productionMethod?: ProductionMethod;
	fabricType?: string | null;
	isActive: boolean;
	isCustomizable: boolean;
	images: { id: string; url: string; alt?: string | null; position: number }[];
	variants: {
		id: string;
		sku: string;
		colorName: string;
		colorHex: string;
		size: string;
		priceDeltaMinor: number;
		stockQuantity: number;
		mockupUrl?: string | null;
		isActive: boolean;
	}[];
	printAreas: {
		id: string;
		name: string;
		widthMm: number;
		heightMm: number;
		offsetXMm: number;
		offsetYMm: number;
		mockupPxPerMm: number;
		minDpi: number;
	}[];
	discountTiers: { id: string; minQuantity: number; discountPercent: number; isActive: boolean }[];
}

const FILE_URL = /\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** Відповідь API віддає зображення за URL `/api/files/{id}`; для збереження потрібен сам id. */
export function fileIdFromUrl(url: string | null | undefined): string | null {
	return url ? (FILE_URL.exec(url)?.[1] ?? null) : null;
}

export function draftFromProduct(product: ProductResponse): ProductDraft {
	return {
		name: product.name,
		slug: product.slug,
		categoryId: product.category?.id ?? '',
		description: product.description ?? '',
		price: fromMinor(product.basePriceMinor),
		productionMethod: product.productionMethod ?? 'dtg',
		fabricType: product.fabricType ?? '',
		isActive: product.isActive,
		isCustomizable: product.isCustomizable,
		images: [...product.images]
			.sort((a, b) => a.position - b.position)
			.flatMap((image) => {
				const fileId = fileIdFromUrl(image.url);
				return fileId ? [{ id: image.id, fileId, url: image.url, alt: image.alt ?? '' }] : [];
			}),
		variants: product.variants.map((variant) => ({
			id: variant.id,
			sku: variant.sku,
			colorName: variant.colorName,
			colorHex: variant.colorHex,
			size: variant.size,
			priceDelta: fromMinor(variant.priceDeltaMinor),
			stock: String(variant.stockQuantity),
			mockupFileId: fileIdFromUrl(variant.mockupUrl),
			isActive: variant.isActive
		})),
		printAreas: product.printAreas.map((area) => ({
			id: area.id,
			name: area.name,
			widthMm: String(area.widthMm),
			heightMm: String(area.heightMm),
			offsetXMm: String(area.offsetXMm),
			offsetYMm: String(area.offsetYMm),
			mockupPxPerMm: String(area.mockupPxPerMm),
			minDpi: String(area.minDpi)
		})),
		discountTiers: product.discountTiers.map((tier) => ({
			id: tier.id,
			minQuantity: String(tier.minQuantity),
			discountPercent: String(tier.discountPercent),
			isActive: tier.isActive
		}))
	};
}

// --- З чернетки в запит -----------------------------------------------------------

export interface DraftIssue {
	field: string;
	message: string;
}

function number(value: string): number | null {
	const normalized = value.trim().replace(',', '.');
	if (normalized === '') return null;
	const parsed = Number(normalized);
	return Number.isFinite(parsed) ? parsed : null;
}

function integer(value: string): number | null {
	const parsed = number(value);
	return parsed !== null && Number.isInteger(parsed) ? parsed : null;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU = /^[A-Za-z0-9._-]+$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;

function duplicated(values: string[]): string[] {
	const seen = new Set<string>();
	const result = new Set<string>();
	for (const value of values) {
		if (seen.has(value)) result.add(value);
		seen.add(value);
	}
	return [...result];
}

/** Перетворює чернетку на запит або повертає список помилок із полями (для підсвічування в формі). */
export function draftToInput(
	draft: ProductDraft
): { ok: true; input: ProductAggregateInput } | { ok: false; issues: DraftIssue[] } {
	const issues: DraftIssue[] = [];
	const fail = (field: string, message: string) => issues.push({ field, message });

	const name = draft.name.trim();
	if (name.length < 2 || name.length > 140) fail('name', 'Назва від 2 до 140 символів');

	const slug = draft.slug.trim();
	if (slug && (!SLUG.test(slug) || slug.length > 80)) {
		fail('slug', 'Лише малі латинські літери, цифри та дефіси (або залиште порожнім)');
	}

	if (!draft.categoryId) fail('categoryId', 'Оберіть категорію');

	const basePriceMinor = toMinor(draft.price);
	if (basePriceMinor === null || basePriceMinor < 1 || basePriceMinor > 100_000_000) {
		fail('price', 'Ціна більша за 0, до 2 знаків після коми');
	}

	if (draft.description.length > 5000) fail('description', 'Опис до 5000 символів');
	if (draft.fabricType.length > 100) fail('fabricType', 'Тканина до 100 символів');

	const variants: ProductAggregateInput['variants'] = [];
	if (draft.variants.length === 0) fail('variants', 'Потрібен хоча б один варіант');
	if (draft.variants.length > 300) fail('variants', 'Не більше 300 варіантів');
	draft.variants.forEach((variant, index) => {
		const prefix = `variants.${index}`;
		const sku = variant.sku.trim();
		if (!sku || sku.length > 64 || !SKU.test(sku)) fail(`${prefix}.sku`, 'SKU: латиниця, цифри та . _ -');
		if (!variant.colorName.trim() || variant.colorName.length > 50) fail(`${prefix}.colorName`, 'Назва кольору до 50 символів');
		if (!HEX.test(variant.colorHex)) fail(`${prefix}.colorHex`, 'Колір у форматі #aabbcc');
		if (!variant.size.trim() || variant.size.length > 20) fail(`${prefix}.size`, 'Розмір до 20 символів');
		const delta = toSignedMinor(variant.priceDelta);
		if (delta === null || Math.abs(delta) > 1_000_000) fail(`${prefix}.priceDelta`, 'Різниця ціни в гривнях, до 10 000');
		const stock = integer(variant.stock);
		if (stock === null || stock < 0 || stock > 1_000_000) fail(`${prefix}.stock`, 'Залишок: ціле число від 0');
		variants.push({
			id: variant.id,
			sku,
			colorName: variant.colorName.trim(),
			colorHex: variant.colorHex.toLowerCase(),
			size: variant.size.trim(),
			priceDeltaMinor: delta ?? 0,
			stockQuantity: stock ?? 0,
			mockupFileId: variant.mockupFileId,
			isActive: variant.isActive
		});
	});
	for (const sku of duplicated(variants.map((variant) => variant.sku.toLowerCase()))) {
		fail('variants', `SKU «${sku}» повторюється`);
	}
	for (const pair of duplicated(variants.map((variant) => `${variant.colorName.toLowerCase()} / ${variant.size.toLowerCase()}`))) {
		fail('variants', `Варіант «${pair}» повторюється`);
	}

	const printAreas: ProductAggregateInput['printAreas'] = [];
	if (draft.printAreas.length === 0) fail('printAreas', 'Потрібна хоча б одна зона друку');
	if (draft.printAreas.length > 10) fail('printAreas', 'Не більше 10 зон друку');
	draft.printAreas.forEach((area, index) => {
		const prefix = `printAreas.${index}`;
		const widthMm = number(area.widthMm);
		const heightMm = number(area.heightMm);
		const offsetXMm = number(area.offsetXMm);
		const offsetYMm = number(area.offsetYMm);
		const pxPerMm = number(area.mockupPxPerMm);
		const minDpi = integer(area.minDpi);
		if (!area.name.trim() || area.name.length > 100) fail(`${prefix}.name`, 'Назва зони до 100 символів');
		if (widthMm === null || widthMm < 1 || widthMm > 5000) fail(`${prefix}.widthMm`, 'Ширина 1…5000 мм');
		if (heightMm === null || heightMm < 1 || heightMm > 5000) fail(`${prefix}.heightMm`, 'Висота 1…5000 мм');
		if (offsetXMm === null || Math.abs(offsetXMm) > 5000) fail(`${prefix}.offsetXMm`, 'Зсув X у межах ±5000 мм');
		if (offsetYMm === null || Math.abs(offsetYMm) > 5000) fail(`${prefix}.offsetYMm`, 'Зсув Y у межах ±5000 мм');
		if (pxPerMm === null || pxPerMm < 0.1 || pxPerMm > 100) fail(`${prefix}.mockupPxPerMm`, 'Масштаб макета 0.1…100 px/мм');
		if (minDpi === null || minDpi < 72 || minDpi > 1200) fail(`${prefix}.minDpi`, 'Мінімальний DPI 72…1200');
		printAreas.push({
			id: area.id,
			name: area.name.trim(),
			widthMm: widthMm ?? 0,
			heightMm: heightMm ?? 0,
			offsetXMm: offsetXMm ?? 0,
			offsetYMm: offsetYMm ?? 0,
			mockupPxPerMm: pxPerMm ?? 3.7795,
			minDpi: minDpi ?? 150
		});
	});
	for (const dup of duplicated(printAreas.map((area) => area.name.toLowerCase()))) {
		fail('printAreas', `Зона «${dup}» повторюється`);
	}

	const discountTiers: ProductAggregateInput['discountTiers'] = [];
	if (draft.discountTiers.length > 20) fail('discountTiers', 'Не більше 20 щаблів знижки');
	draft.discountTiers.forEach((tier, index) => {
		const prefix = `discountTiers.${index}`;
		const minQuantity = integer(tier.minQuantity);
		const percent = number(tier.discountPercent);
		if (minQuantity === null || minQuantity < 1 || minQuantity > 500) fail(`${prefix}.minQuantity`, 'Кількість 1…500');
		if (percent === null || percent < 0 || percent > 100) fail(`${prefix}.discountPercent`, 'Знижка 0…100%');
		discountTiers.push({
			id: tier.id,
			minQuantity: minQuantity ?? 0,
			discountPercent: percent ?? 0,
			isActive: tier.isActive
		});
	});
	for (const dup of duplicated(discountTiers.map((tier) => String(tier.minQuantity)))) {
		fail('discountTiers', `Щабель від ${dup} шт. повторюється`);
	}

	if (draft.images.length > 20) fail('images', 'Не більше 20 зображень');

	if (issues.length > 0 || basePriceMinor === null) return { ok: false, issues };

	return {
		ok: true,
		input: {
			name,
			...(slug ? { slug } : {}),
			categoryId: draft.categoryId,
			description: draft.description.trim() || null,
			basePriceMinor,
			currency: 'UAH',
			productionMethod: draft.productionMethod,
			fabricType: draft.fabricType.trim() || null,
			isActive: draft.isActive,
			isCustomizable: draft.isCustomizable,
			images: draft.images.map((image, position) => ({
				id: image.id,
				fileId: image.fileId,
				position,
				alt: image.alt.trim() || null
			})),
			variants,
			printAreas,
			discountTiers
		}
	};
}

/** Як `toMinor`, але допускає мінус: різниця ціни варіанта може бути від'ємною. */
export function toSignedMinor(value: string): number | null {
	const trimmed = value.trim();
	if (trimmed.startsWith('-')) {
		const rest = toMinor(trimmed.slice(1));
		return rest === null ? null : rest === 0 ? 0 : -rest;
	}
	return toMinor(trimmed === '' ? '0' : trimmed);
}

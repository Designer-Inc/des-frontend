// The catalog API stores product, colour and print-area names in English (seed
// data and admin input). These helpers give the storefront Ukrainian labels
// while the English values stay as keys for lookups such as product-art.ts.

const PRODUCT_NAMES: Record<string, string> = {
	'classic-tshirt': 'Класична футболка',
	'heavy-tshirt': 'Щільна футболка',
	'classic-hoodie': 'Класичне худі',
	'oversize-hoodie': 'Худі оверсайз',
	'classic-mug': 'Класична чашка',
	'enamel-mug': 'Емальована чашка',
	'art-poster': 'Арт-постер',
	'poster-a2': 'Постер A2',
	'eco-bag': 'Екосумка',
	'canvas-tote': 'Сумка-шопер'
};

// Cart lines and order items carry only the API name, not the slug.
const PRODUCT_NAMES_BY_EN: Record<string, string> = {
	'classic t-shirt': PRODUCT_NAMES['classic-tshirt'],
	'heavy t-shirt': PRODUCT_NAMES['heavy-tshirt'],
	'classic hoodie': PRODUCT_NAMES['classic-hoodie'],
	'oversize hoodie': PRODUCT_NAMES['oversize-hoodie'],
	'classic mug': PRODUCT_NAMES['classic-mug'],
	'enamel mug': PRODUCT_NAMES['enamel-mug'],
	'art poster': PRODUCT_NAMES['art-poster'],
	'poster a2': PRODUCT_NAMES['poster-a2'],
	'eco bag': PRODUCT_NAMES['eco-bag'],
	'canvas tote': PRODUCT_NAMES['canvas-tote']
};

const COLOR_NAMES: Record<string, string> = {
	black: 'Чорний',
	white: 'Білий',
	grey: 'Сірий',
	gray: 'Сірий',
	'light grey': 'Світло-сірий',
	'dark grey': 'Темно-сірий',
	natural: 'Натуральний',
	beige: 'Бежевий',
	cream: 'Кремовий',
	sand: 'Пісочний',
	red: 'Червоний',
	burgundy: 'Бордовий',
	pink: 'Рожевий',
	orange: 'Помаранчевий',
	yellow: 'Жовтий',
	green: 'Зелений',
	olive: 'Оливковий',
	khaki: 'Хакі',
	blue: 'Синій',
	'light blue': 'Блакитний',
	navy: 'Темно-синій',
	purple: 'Фіолетовий',
	brown: 'Коричневий'
};

const PRINT_AREA_NAMES: Record<string, string> = {
	front: 'Спереду',
	back: 'Ззаду',
	sleeve: 'Рукав',
	left_sleeve: 'Лівий рукав',
	right_sleeve: 'Правий рукав',
	chest: 'Груди',
	pocket: 'Кишеня',
	hood: 'Капюшон',
	wrap: 'Навколо',
	full: 'Уся площа'
};

const SIZE_NAMES: Record<string, string> = {
	'one size': 'Універсальний'
};

function key(value: string): string {
	return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Ukrainian product name by slug, then by the known English name, else the API name. */
export function productName(product: { slug?: string | null; name: string }): string {
	return (
		(product.slug ? PRODUCT_NAMES[product.slug] : undefined) ??
		PRODUCT_NAMES_BY_EN[key(product.name)] ??
		product.name
	);
}

export function colorName(name: string): string {
	return COLOR_NAMES[key(name)] ?? name;
}

/** "front", "left-sleeve", "Left sleeve" → Ukrainian label; unknown keys pass through. */
export function printAreaName(name: string): string {
	const normalized = key(name).replace(/[\s-]+/g, '_');
	if (PRINT_AREA_NAMES[normalized]) return PRINT_AREA_NAMES[normalized];
	if (normalized.includes('sleeve')) return PRINT_AREA_NAMES.sleeve;
	return name;
}

/** "330 ml" → "330 мл", "One size" → "Універсальний"; letter sizes stay as they are. */
export function sizeName(size: string): string {
	const known = SIZE_NAMES[key(size)];
	if (known) return known;
	return size.replace(/(\d)\s*ml\b/i, '$1 мл');
}

/** Variant label in the "Колір / Розмір" format the backend also uses for order items. */
export function variantLabel(variant: { colorName: string; size: string }): string {
	return `${colorName(variant.colorName)} / ${sizeName(variant.size)}`;
}

/** Translates stored labels like "Black / M · зразок" (cart lines, order items). */
export function localizeVariantName(value: string): string {
	const [main, ...suffix] = value.split(' · ');
	const parts = main.split(' / ');
	if (parts.length !== 2) return value;
	const label = `${colorName(parts[0])} / ${sizeName(parts[1])}`;
	return [label, ...suffix].join(' · ');
}

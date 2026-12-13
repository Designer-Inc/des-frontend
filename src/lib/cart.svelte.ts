import {
	cartCount,
	cartKey,
	CART_STORAGE_KEY,
	normalizeQuantity,
	parseCart,
	withPersonalization,
	type CartItem,
	type ItemPersonalization
} from './cart';

let items = $state<CartItem[]>([]);
let hydrated = $state(false);

function persist(): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

export const cart = {
	get items(): CartItem[] {
		return items;
	},
	get hydrated(): boolean {
		return hydrated;
	},
	get count(): number {
		return cartCount(items);
	},

	hydrate(): void {
		if (hydrated) return;
		if (typeof localStorage !== 'undefined') {
			items = parseCart(localStorage.getItem(CART_STORAGE_KEY));
		}
		hydrated = true;
	},

	add(item: CartItem): void {
		const key = cartKey(item);
		const existing = items.find((entry) => cartKey(entry) === key);
		if (existing) {
			if (!existing.personalization && !existing.isSample) {
				existing.quantity = normalizeQuantity(existing.quantity + item.quantity);
			}
		} else {
			items = [...items, { ...item, quantity: normalizeQuantity(item.quantity) }];
		}
		persist();
	},

	setQuantity(key: string, quantity: number): void {
		const next = normalizeQuantity(quantity);
		items = items.map((item) =>
			cartKey(item) === key && !item.personalization ? { ...item, quantity: next } : item
		);
		persist();
	},

	/** Прикріплює список імен: кількість товару має дорівнювати кількості імен (вимога бекенду). */
	setPersonalization(key: string, value: ItemPersonalization | null): void {
		items = items.map((item) =>
			cartKey(item) === key ? withPersonalization(item, value) : item
		);
		persist();
	},

	remove(key: string): void {
		items = items.filter((item) => cartKey(item) !== key);
		persist();
	},

	clear(): void {
		items = [];
		persist();
	}
};

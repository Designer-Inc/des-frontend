import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { apiFetch } from "#lib/server/api";
import type { ProductDetail } from "#lib/types";

export const load: PageServerLoad = async (event) => {
	const response = await apiFetch(event, `/products/${event.params.productId}`);

	if (response.status === 404) {
		throw error(404, "Товар не знайдено");
	}

	if (!response.ok) {
		throw error(502, "Товар тимчасово недоступний");
	}

	return { product: (await response.json()) as ProductDetail };
};

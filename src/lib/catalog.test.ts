import { describe, expect, it } from 'bun:test';
import { catalogPath, productPath, ukSlug } from './catalog';
import { jsonLdScript } from './seo';

describe('catalogPath', () => {
	it('puts the category slug in the path and drops empty defaults', () => {
		expect(catalogPath({ slug: 'drinkware' })).toBe('/catalog/drinkware');
		expect(catalogPath({ slug: 'drinkware' }, { sort: 'newest', page: 1 })).toBe(
			'/catalog/drinkware'
		);
		expect(catalogPath({ slug: 'drinkware' }, { sort: 'price_asc', page: 3 })).toBe(
			'/catalog/drinkware?sort=price_asc&page=3'
		);
	});

	it('keeps search and pagination on the plain catalog', () => {
		expect(catalogPath(null, { q: 'mug', page: 2 })).toBe('/catalog?q=mug&page=2');
	});
});

describe('ukSlug', () => {
	it('transliterates Ukrainian category names', () => {
		expect(ukSlug('Посуд')).toBe('posud');
		expect(ukSlug('Одяг і аксесуари')).toBe('odiah-i-aksesuary');
	});
});

describe('productPath', () => {
	it('uses the product slug', () => {
		expect(productPath({ slug: 'enamel-mug' })).toBe('/product/enamel-mug');
		expect(productPath({ slug: 'a b' })).toBe('/product/a%20b');
	});
});

describe('jsonLdScript', () => {
	it('cannot close its script tag early', () => {
		const output = jsonLdScript({ name: '</script><script>alert(1)</script>' });

		expect(output.match(/<\/script>/g)?.length).toBe(1);
		expect(output).toContain('\\u003c/script>');
	});
});

import { describe, expect, it } from 'bun:test';
import { buildSitemap } from './sitemap';

describe('buildSitemap', () => {
	it('lists absolute URLs with optional lastmod', () => {
		const xml = buildSitemap('https://designer.r0ma.top', [
			{ path: '/' },
			{ path: '/product/classic-tshirt', lastmod: '2026-12-01T10:20:00Z' }
		]);
		expect(xml).toStartWith('<?xml version="1.0" encoding="UTF-8"?>');
		expect(xml).toContain('<loc>https://designer.r0ma.top/</loc>');
		expect(xml).toContain(
			'<url><loc>https://designer.r0ma.top/product/classic-tshirt</loc><lastmod>2026-12-01</lastmod></url>'
		);
	});

	it('escapes XML and skips duplicates and invalid dates', () => {
		const xml = buildSitemap('https://example.test', [
			{ path: '/catalog?q=a&sort=b' },
			{ path: '/catalog?q=a&sort=b' },
			{ path: '/designs/1', lastmod: 'not a date' }
		]);
		expect(xml).toContain('<loc>https://example.test/catalog?q=a&amp;sort=b</loc>');
		expect(xml.match(/<url>/g)?.length).toBe(2);
		expect(xml).not.toContain('<lastmod>');
	});

	it('produces a valid empty set', () => {
		expect(buildSitemap('https://example.test', [])).toContain('<urlset');
	});
});

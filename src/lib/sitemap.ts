export interface SitemapEntry {
	path: string;
	lastmod?: string | null;
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/** W3C date (YYYY-MM-DD) from an ISO timestamp; invalid input is dropped. */
function lastmodDate(value: string | null | undefined): string | null {
	if (!value) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

/** Builds sitemap XML; duplicate paths are listed once. */
export function buildSitemap(origin: string, entries: SitemapEntry[]): string {
	const seen = new Set<string>();
	const urls: string[] = [];
	for (const entry of entries) {
		const loc = new URL(entry.path, origin).href;
		if (seen.has(loc)) continue;
		seen.add(loc);
		const lastmod = lastmodDate(entry.lastmod);
		urls.push(
			`\t<url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
		);
	}
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...urls,
		'</urlset>',
		''
	].join('\n');
}

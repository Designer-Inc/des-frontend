export function jsonLdScript(value: unknown): string {
	const json = JSON.stringify(value).replace(/</g, '\\u003c');
	return `<script type="application/ld+json">${json}</script>`;
}

export function siteJsonLd(origin: string): Record<string, unknown> {
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				name: 'Дизайнер',
				url: origin,
				logo: new URL('/apple-touch-icon.png', origin).href
			},
			{
				'@type': 'WebSite',
				name: 'Дизайнер',
				url: origin,
				inLanguage: 'uk-UA'
			}
		]
	};
}

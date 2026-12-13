import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_FESTIVE: {
		public: true,
		description: 'Festive theme: "on", "off" or "auto" (1 Dec to 14 Jan in Kyiv). Defaults to auto.',
		schema: (value) => value ?? 'auto'
	}
});

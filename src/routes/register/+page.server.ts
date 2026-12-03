import type { PageServerLoad } from "./$types";
import { apiFetch } from "#lib/server/api";

interface LegalVersions {
	termsVersion: string;
	privacyVersion: string;
}

export const load: PageServerLoad = async (event) => {
	const response = await apiFetch(event, "/config");

	if (!response.ok) {
		return { termsVersion: "", privacyVersion: "" } satisfies LegalVersions;
	}

	const config = (await response.json()) as LegalVersions;
	return { termsVersion: config.termsVersion, privacyVersion: config.privacyVersion };
};

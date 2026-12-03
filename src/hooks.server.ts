import type { Handle } from "@sveltejs/kit/hooks";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const SECURITY_HEADERS = {
	"strict-transport-security": "max-age=31536000; includeSubDomains",
	"x-content-type-options": "nosniff",
	"x-frame-options": "DENY",
	"referrer-policy": "strict-origin-when-cross-origin",
	"permissions-policy": "camera=(), microphone=(), geolocation=()"
};

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.protocol === "http:" && !LOCAL_HOSTS.has(event.url.hostname)) {
		const secure = new URL(event.url);
		secure.protocol = "https:";
		return new Response(null, { status: 308, headers: { location: secure.toString() } });
	}

	const response = await resolve(event);

	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(name, value);
	}

	return response;
};

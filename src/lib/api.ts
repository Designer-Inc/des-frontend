interface ApiErrorBody {
	code: string;
	message: string;
	details?: Array<{ field?: string; message: string }>;
	requestId?: string;
}

export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly details: ApiErrorBody["details"];
	readonly requestId: string | null;

	constructor(status: number, body: Partial<ApiErrorBody>) {
		super(body.message ?? "Не вдалося виконати запит");
		this.name = "ApiError";
		this.status = status;
		this.code = body.code ?? "INTERNAL_ERROR";
		this.details = body.details;
		this.requestId = body.requestId ?? null;
	}
}

// Access token lives in memory only; the refresh token is an HttpOnly cookie.
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export function setAccessToken(token: string | null): void {
	accessToken = token;
}

export function refreshAccessToken(): Promise<boolean> {
	if (!refreshing) {
		refreshing = fetch("/api/auth/refresh", { method: "POST" })
			.then(async (response) => {
				if (!response.ok) {
					accessToken = null;
					return false;
				}
				const body = (await response.json()) as { accessToken: string };
				accessToken = body.accessToken;
				return true;
			})
			.catch(() => false)
			.finally(() => {
				refreshing = null;
			});
	}

	return refreshing;
}

async function send<T>(path: string, init: RequestInit, retry: boolean): Promise<T> {
	const headers = new Headers(init.headers);
	if (init.body !== undefined && !headers.has("content-type")) {
		headers.set("content-type", "application/json");
	}
	if (accessToken) {
		headers.set("authorization", `Bearer ${accessToken}`);
	}

	const response = await fetch(`/api${path}`, { ...init, headers });

	if (response.status === 401 && retry && path !== "/auth/refresh" && (await refreshAccessToken())) {
		return send<T>(path, init, false);
	}

	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as Partial<ApiErrorBody> & {
			error?: Partial<ApiErrorBody>;
		};
		throw new ApiError(response.status, body.error ?? body);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	const text = await response.text();
	return (text ? JSON.parse(text) : undefined) as T;
}

export function api<T>(path: string, init: RequestInit = {}): Promise<T> {
	return send<T>(path, init, true);
}

/** Бінарна відповідь (наприклад, PDF рахунку): потрібен заголовок Authorization, тому звичайне посилання не підходить. */
export async function apiBlob(path: string, retry = true): Promise<Blob> {
	const headers = new Headers();
	if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);

	const response = await fetch(`/api${path}`, { headers });
	if (response.status === 401 && retry && (await refreshAccessToken())) {
		return apiBlob(path, false);
	}
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as Partial<ApiErrorBody> & {
			error?: Partial<ApiErrorBody>;
		};
		throw new ApiError(response.status, body.error ?? body);
	}
	return response.blob();
}

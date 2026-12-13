import { api, refreshAccessToken, setAccessToken } from "#lib/api";
import type { AuthResponse, RegisterInput, RegisterResponse, User } from "#lib/auth";
import { shouldTryRefresh, WAS_LOGGED_IN_KEY } from "#lib/session-hint";

let user = $state<User | null>(null);
let restored = $state(false);

export const session = {
	get user(): User | null {
		return user;
	},
	get restored(): boolean {
		return restored;
	},

	has(permission: string): boolean {
		return user?.permissions.includes(permission) ?? false;
	}
};

export function updateSessionUser(next: User | null): void {
	user = next;
}

function rememberLogin(value: boolean): void {
	if (typeof localStorage === "undefined") return;
	try {
		if (value) localStorage.setItem(WAS_LOGGED_IN_KEY, "1");
		else localStorage.removeItem(WAS_LOGGED_IN_KEY);
	} catch {
		// Storage can be blocked (private mode); the hint cookie still works.
	}
}

function wasLoggedIn(): boolean {
	try {
		return typeof localStorage !== "undefined" && localStorage.getItem(WAS_LOGGED_IN_KEY) === "1";
	} catch {
		return false;
	}
}

export async function restoreSession(): Promise<void> {
	if (restored) {
		return;
	}

	try {
		const cookies = typeof document === "undefined" ? "" : document.cookie;
		if (!shouldTryRefresh(cookies, wasLoggedIn())) {
			user = null;
			return;
		}
		if (await refreshAccessToken()) {
			user = await api<User>("/auth/me");
			rememberLogin(true);
		} else {
			rememberLogin(false);
		}
	} catch {
		user = null;
	} finally {
		restored = true;
	}
}

export async function login(email: string, password: string): Promise<AuthResponse> {
	const result = await api<AuthResponse>("/auth/login", {
		method: "POST",
		body: JSON.stringify({ email, password })
	});

	setAccessToken(result.accessToken);
	user = result.user;
	restored = true;
	rememberLogin(true);

	return result;
}

export async function loginWithGoogle(idToken: string): Promise<AuthResponse> {
	const result = await api<AuthResponse>("/auth/oauth/google", {
		method: "POST",
		body: JSON.stringify({ idToken })
	});

	setAccessToken(result.accessToken);
	user = result.user;
	restored = true;
	rememberLogin(true);

	return result;
}

export async function register(input: RegisterInput): Promise<RegisterResponse> {
	const result = await api<RegisterResponse>("/auth/register", {
		method: "POST",
		body: JSON.stringify(input)
	});

	if (result.accessToken) {
		setAccessToken(result.accessToken);
		user = result.user;
		rememberLogin(true);
	}
	restored = true;

	return result;
}

export async function logout(): Promise<void> {
	try {
		await api<void>("/auth/logout", { method: "POST" });
	} catch (error) {
		// The local session is cleared below even when the server call fails.
		console.error("Logout request failed", error);
	} finally {
		setAccessToken(null);
		user = null;
		rememberLogin(false);
	}
}

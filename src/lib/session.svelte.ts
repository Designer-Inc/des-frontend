import { api, refreshAccessToken, setAccessToken } from "#lib/api";
import type { AuthResponse, RegisterInput, RegisterResponse, User } from "#lib/auth";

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

export async function restoreSession(): Promise<void> {
	if (restored) {
		return;
	}

	try {
		if (await refreshAccessToken()) {
			user = await api<User>("/auth/me");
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
	}
	restored = true;

	return result;
}

export async function logout(): Promise<void> {
	try {
		await api<void>("/auth/logout", { method: "POST" });
	} finally {
		setAccessToken(null);
		user = null;
	}
}

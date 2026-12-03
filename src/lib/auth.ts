// Types mirror des-docs/openapi.yaml (User, AuthResponse, RegisterRequest).

export type UserRole = "customer" | "moderator" | "admin" | "super_admin";
export type UserStatus = "active" | "pending" | "blocked" | "deleted";
export type Locale = "uk" | "en";

export interface User {
	id: string;
	email: string;
	fullName: string;
	phone: string | null;
	role: UserRole;
	status: UserStatus;
	locale: Locale;
	avatarUrl: string | null;
	permissions: string[];
	createdAt: string;
}

export interface AuthResponse {
	accessToken: string;
	tokenType: "Bearer";
	expiresIn: number;
	user: User;
	permissions: string[];
}

export interface RegisterResponse {
	user: User;
	requiresEmailConfirmation: boolean;
	accessToken: string | null;
	expiresIn: number | null;
	permissions: string[];
}

export interface RegisterInput {
	email: string;
	password: string;
	fullName: string;
	phone?: string;
	locale: Locale;
	acceptTerms: boolean;
	acceptPrivacy: boolean;
	termsVersion: string;
	privacyVersion: string;
}

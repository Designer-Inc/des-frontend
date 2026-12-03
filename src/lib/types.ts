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

export interface Category {
	id: string;
	name: string;
	slug: string;
	description: string | null;
	position: number;
	isActive: boolean;
}

export interface ProductSummary {
	id: string;
	name: string;
	slug: string;
	category?: Category;
	basePriceMinor: number;
	currency: string;
	coverImageUrl: string | null;
	productionMethod: "dtg" | "dtf" | "sublimation";
	fabricType: string | null;
	isActive: boolean;
}

export interface PageMeta {
	page: number;
	limit: number;
	total: number;
	hasMore: boolean;
}

export interface ProductList extends PageMeta {
	items: ProductSummary[];
}

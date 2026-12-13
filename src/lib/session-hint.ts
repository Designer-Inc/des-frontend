// The refresh token is an HttpOnly cookie, so scripts cannot tell a guest from
// a signed-in visitor. The backend sets a readable `des_session=1` hint next
// to it; without the hint a guest would hit POST /auth/refresh on every page
// load and get a 401 in the console.

export const SESSION_HINT_COOKIE = 'des_session';

/**
 * Set after a successful login or restore. Covers sessions opened before the
 * backend started sending the hint cookie: they get one refresh attempt, and
 * the flag is dropped if it fails.
 */
export const WAS_LOGGED_IN_KEY = 'des-was-logged-in';

export function hasSessionHint(cookieHeader: string): boolean {
	return cookieHeader
		.split(';')
		.some((part) => part.trim() === `${SESSION_HINT_COOKIE}=1`);
}

export function shouldTryRefresh(cookieHeader: string, wasLoggedIn: boolean): boolean {
	return wasLoggedIn || hasSessionHint(cookieHeader);
}

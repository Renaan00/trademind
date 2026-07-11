/**
 * Authentication helpers for server functions.
 *
 * The proxy automatically injects an `x-whop-user-id` header on every
 * request (both dev and production). These helpers read that header.
 *
 * Do NOT verify user tokens manually — the proxy handles verification
 * before the request reaches your server function.
 *
 * @example
 * ```typescript
 * import { getUserId, requireUserId } from "@/lib/auth";
 *
 * // Optional — returns null if not authenticated
 * const userId = getUserId();
 *
 * // Required — throws if not authenticated
 * const userId = requireUserId();
 * ```
 */

import { getRequest } from "@tanstack/react-start/server";

/**
 * Get the current user's ID, or null if not authenticated.
 * Use this in server functions where authentication is optional.
 */
export function getUserId(): string | null {
	const request = getRequest();
	return request.headers.get("x-whop-user-id");
}

/**
 * Get the current user's ID, or throw if not authenticated.
 * Use this in server functions that require a logged-in user.
 */
export function requireUserId(): string {
	const userId = getUserId();
	if (!userId) {
		throw new Error("Not authenticated");
	}
	return userId;
}

/**
 * Database entry point.
 *
 * Provides a `db()` function that returns a Drizzle ORM client,
 * and a `broadcast()` function to send messages to all connected WebSocket clients.
 *
 * DO NOT MODIFY THIS FILE — it is part of the framework infrastructure.
 */

import { createDevClient, createProductionClient } from './client';

type DrizzleClient = ReturnType<typeof createDevClient>;

let _db: DrizzleClient | null = null;

/**
 * Get the Drizzle database client.
 *
 * Dev: routes queries to the tool server's local SQLite at localhost:8799.
 * Production: routes queries through RPC to the ScopedDatabaseService (env.DB).
 *
 * The client is created once and cached. In production, env.DB is resolved
 * lazily inside each query callback (not at creation time), so there are
 * no stale reference issues.
 */
export function db() {
	if (!_db) {
		// import.meta.env.DEV is a Vite compile-time constant:
		// true during `vite dev`, false in production builds.
		if (import.meta.env.DEV) {
			_db = createDevClient();
		} else {
			_db = createProductionClient();
		}
	}
	return _db;
}

/**
 * Broadcast a JSON message to all connected WebSocket clients.
 * Use this in server functions to push real-time updates to the browser.
 *
 * @param message - Any JSON-serializable object to send to all clients.
 *
 * @example
 * ```typescript
 * import { broadcast } from "@/db";
 *
 * const updateItem = createServerFn({ method: "POST" })
 *   .handler(async () => {
 *     // ... update database ...
 *     await broadcast({ type: "items_updated" });
 *   });
 * ```
 */
export async function broadcast(message: unknown): Promise<void> {
	const payload = JSON.stringify(message);

	if (import.meta.env.DEV) {
		// Dev: POST to tool server which relays to connected WS clients
		await fetch('http://localhost:8799/local-db/broadcast', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ payload }),
		});
	} else {
		// Production: RPC to ScopedDatabaseService → AppDatabaseDO → all WS clients
		const mod = await import('cloudflare:workers');
		await mod.env.DB.broadcast(payload);
	}
}

/**
 * Pre-configured Whop API client.
 *
 * Dev: SDK calls are proxied through the tool-server → worker, which
 *      injects the real API key. The key never enters the container.
 * Production: An outbound worker intercepts fetch() calls to the Whop API
 *             and injects the API key. The key never enters the isolate's env.
 *
 * In both cases, just call `whop()` and use the client — auth is handled
 * automatically by the platform.
 *
 * DO NOT MODIFY THIS FILE — it is part of the framework infrastructure.
 */

import Whop from '@whop/sdk';

let _client: Whop | null = null;

/**
 * Get the pre-authenticated Whop API client.
 *
 * @example
 * ```typescript
 * import { whop } from "@/lib/whop";
 *
 * const client = await whop();
 * const products = await client.products.list();
 * const app = await client.apps.retrieve("app_xxx");
 * ```
 */
export async function whop(): Promise<Whop> {
	if (_client) return _client;

	if (import.meta.env.DEV) {
		// Dev: proxy through tool-server → worker → Whop API
		_client = new Whop({
			appID: process.env.APP_ID,
			apiKey: 'dev-proxy',
			baseURL: 'http://localhost:8799/whop-proxy/api/v1',
		});
	} else {
		// Production: outbound worker intercepts all fetch() calls
		// to the Whop API and injects the real API key automatically.
		// APP_ID is resolved from the isolate env via cloudflare:workers.
		const mod = await import('cloudflare:workers');
		_client = new Whop({
			appID: mod.env.APP_ID as string,
			apiKey: 'outbound-managed',
		});
	}

	return _client;
}

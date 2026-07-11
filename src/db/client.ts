/**
 * Dual-mode Drizzle Database Client
 *
 * Production: sqlite-proxy routes queries through RPC to ScopedDatabaseService.
 *             env.DB is resolved lazily via `await import("cloudflare:workers")`
 *             on each query — never captured/cached at module level.
 *
 * Dev: sqlite-proxy routes queries through the tool server's local SQLite endpoint.
 *
 * DO NOT MODIFY THIS FILE — it is part of the framework infrastructure.
 */

import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

type DrizzleClient = ReturnType<typeof drizzle>;

export function createProductionClient(): DrizzleClient {
	return drizzle(
		async (sql, params, method) => {
			const mod = await import("cloudflare:workers");
			const dbService = mod.env.DB;
			const typedParams = params as unknown[];

			try {
				if (method === "run") {
					await dbService.execRun(sql, typedParams);
					return { rows: [] };
				}

				if (method === "get") {
					const row = await dbService.execOne(sql, typedParams);
					if (!row) return { rows: [] };
					return { rows: [Object.values(row as Record<string, unknown>)] };
				}

				// "all" or "values"
				const rows = await dbService.execAll(sql, typedParams);
				return {
					rows: (rows as Record<string, unknown>[]).map((r) =>
						Object.values(r),
					),
				};
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				console.error(`Database query failed: ${sql}`);
				console.error(`Params: ${JSON.stringify(typedParams)}`);
				console.error(`Error: ${message}`);
				throw new Error(
					`Failed query: ${sql}\nParams: ${JSON.stringify(typedParams)}\nError: ${message}`,
				);
			}
		},
		{ schema },
	);
}

/**
 * Serialize params for JSON transport.
 * Uint8Array/ArrayBuffer can't be JSON-serialized natively,
 * so we encode them as tagged objects that the local-db endpoint decodes.
 */
function serializeParams(params: unknown[]): unknown[] {
	return params.map((p) => {
		if (p instanceof Uint8Array || p instanceof ArrayBuffer) {
			const bytes = p instanceof Uint8Array ? p : new Uint8Array(p);
			return { __type: "blob", data: Array.from(bytes) };
		}
		return p;
	});
}

export function createDevClient(): DrizzleClient {
	return drizzle(
		async (sql, params, method) => {
			const res = await fetch("http://localhost:8799/local-db", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					sql,
					params: serializeParams(params as unknown[]),
					method,
				}),
			});

			if (!res.ok) {
				const body = (await res.json()) as { error?: string };
				throw new Error(body.error ?? `Local DB request failed: ${res.status}`);
			}

			return (await res.json()) as { rows: unknown[][] };
		},
		{ schema },
	);
}

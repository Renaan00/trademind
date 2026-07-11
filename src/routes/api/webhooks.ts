/**
 * Webhook handler for Whop platform events.
 *
 * This endpoint receives pre-verified webhook events from the Whop platform.
 * You do NOT need to verify webhook signatures — the platform verifies them
 * before forwarding to this handler.
 *
 * Events are delivered for all V1 webhook event types automatically.
 * See: https://dev.whop.com/api-reference/v5/webhooks
 */

import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import type { UnwrapWebhookEvent } from "@whop/sdk/resources/webhooks";

export const Route = createFileRoute("/api/webhooks")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const event = (await request.json()) as UnwrapWebhookEvent;

				console.log(`[webhook] Received event: ${event.type}`);

				// Handle events by type — switch narrows event.data automatically
				switch (event.type) {
					// Uncomment and handle the events you need:
					//
					// case "membership.activated":
					//   // event.data is typed as Membership
					//   break;
					// case "membership.deactivated":
					//   // event.data is typed as Membership
					//   break;
					// case "payment.succeeded":
					//   // event.data is typed as Payment
					//   break;

					default:
						console.log(`[webhook] Unhandled event type: ${event.type}`);
				}

				return Response.json({ handled: true });
			},
		},
	},
});

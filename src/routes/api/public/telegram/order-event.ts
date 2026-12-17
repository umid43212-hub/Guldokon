import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { corsJson, corsPreflight } from "@/lib/cors";
import { notifyOwnersNewOrder, notifyOwnersReceived } from "@/lib/telegram.server";

const body = z.object({ token: z.string().regex(/^[a-f0-9]{32}$/) });

/**
 * The storefront calls this after an order is placed or the buyer confirms receipt.
 * The caller proves itself with the order's secret token, gets no order data back,
 * and each message to the owner is sent once however often this is called.
 */
export const Route = createFileRoute("/api/public/telegram/order-event")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => {
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return corsJson({ ok: false }, 400);
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const { data: order } = await db.from("orders").select("*").eq("public_token", parsed.data.token).maybeSingle();
        if (!order) return corsJson({ ok: false }, 404);
        const now = new Date().toISOString();

        if (!order.notified_at) {
          const { data: claimed } = await db.from("orders").update({ notified_at: now }).eq("id", order.id).is("notified_at", null).select("id").maybeSingle();
          if (claimed) await notifyOwnersNewOrder(db, order).catch((e: unknown) => console.error("new order notify failed", e));
        }
        if (order.status === "received" && !order.received_notified_at) {
          const { data: claimed } = await db
            .from("orders")
            .update({ received_notified_at: now })
            .eq("id", order.id)
            .is("received_notified_at", null)
            .select("id")
            .maybeSingle();
          if (claimed) await notifyOwnersReceived(db, order).catch((e: unknown) => console.error("received notify failed", e));
        }
        return corsJson({ ok: true });
      },
    },
  },
});
